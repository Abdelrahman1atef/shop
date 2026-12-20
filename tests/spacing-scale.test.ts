// @vitest-environment node
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * SPACING-SCALE: every spacing declaration in the three apps reads the one scale.
 *
 * `tokens.css` holds the scale (4, 8, 12, 16, 24, 32, 48) and the layout tokens built on it
 * (`--gutter`, `--card-pad`, `--section-gap`, `--grid-gap`). A raw px value in a padding, a
 * margin or a gap is a value that skipped the scale, which is how the screens drifted apart
 * in the first place. 1px and 2px are allowed: they are hairlines and optical nudges, not
 * rhythm. A scale step written inside a `var()` fallback is allowed too, because the fallback
 * restates the token it stands in for; the same number written straight into the value is not.
 */

const root = resolve(__dirname, "..");
const SCALE = [4, 8, 12, 16, 24, 32, 48];
const HAIRLINE = [1, 2];
const PROPS = [
  "gap", "row-gap", "column-gap",
  "padding", "padding-block", "padding-inline", "padding-block-start", "padding-block-end",
  "padding-inline-start", "padding-inline-end", "padding-top", "padding-bottom",
  "padding-left", "padding-right",
  "margin", "margin-block", "margin-inline", "margin-block-start", "margin-block-end",
  "margin-inline-start", "margin-inline-end", "margin-top", "margin-bottom",
  "margin-left", "margin-right",
];
const declaration = new RegExp(`^\\s*(${PROPS.join("|")})\\s*:\\s*([^;]+);`);

function walkFiles(suffix: string): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(suffix)) files.push(path);
    }
  };
  walk(join(root, "apps"));
  walk(join(root, "packages"));
  return files;
}

const stylesheets = () => walkFiles(".css");
const components = () => walkFiles(".tsx");

/** Ranges of the value that sit inside a `var(...)` call, so a fallback can be told from a bare value. */
function fallbackRanges(value: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  for (let i = 0; i < value.length; i += 1) {
    if (!value.startsWith("var(", i)) continue;
    let depth = 0;
    let j = i + 3;
    for (; j < value.length; j += 1) {
      if (value[j] === "(") depth += 1;
      else if (value[j] === ")") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    ranges.push([i, j]);
    i = j;
  }
  return ranges;
}

/** The px values in one declaration that skipped the scale. */
function offScaleValues(value: string): string[] {
  const ranges = fallbackRanges(value);
  const offenders: string[] = [];
  for (const match of value.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)px/g)) {
    const number = Number(match[1]);
    const at = match.index ?? 0;
    const inFallback = ranges.some(([from, to]) => at > from && at < to);
    if (inFallback) {
      if (!SCALE.includes(number)) offenders.push(match[0]);
      continue;
    }
    if (!HAIRLINE.includes(number)) offenders.push(match[0]);
  }
  return offenders;
}

/** Every spacing declaration in the walked stylesheets that does not read the scale. */
function offenders(): string[] {
  const found: string[] = [];
  for (const file of stylesheets()) {
    readFileSync(file, "utf8").split("\n").forEach((line, index) => {
      const match = declaration.exec(line);
      if (!match) return;
      const bad = offScaleValues(match[2]);
      if (bad.length > 0) found.push(`${relative(root, file)}:${index + 1} ${line.trim()} (${bad.join(", ")})`);
    });
  }
  return found;
}

/** The px values in one inline style value that skipped the scale. */
function offScaleInline(value: string): string[] {
  // Only a literal is rhythm. `Math.round(i * 256 - start)` is positioning, and a guard
  // that cannot tell the two apart would be turned off the first time it cried wolf.
  const literal = /^\s*["'`]?([\d.]+)(px|rem|em|%)?["'`]?\s*$/.exec(value);
  if (!literal) return [];
  const number = Number(literal[1]);
  if (literal[2] === "rem" || literal[2] === "em" || literal[2] === "%") return [];
  if (HAIRLINE.includes(number) || SCALE.includes(number)) return [];
  return [literal[0].trim()];
}

/**
 * Inline `style={{ ... }}` props are spacing that never passes through a stylesheet, so a
 * value written there walks past every check above. The same rule applies to it, for the
 * properties that carry rhythm: padding, margin and gap.
 */
function inlineOffenders(files: string[] = components()): string[] {
  const found: string[] = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const block of source.matchAll(/style=\{\{([\s\S]*?)\}\}/g)) {
      const body = block[1];
      const line = source.slice(0, block.index ?? 0).split("\n").length;
      for (const prop of body.matchAll(/\b(padding|margin|gap)[A-Za-z]*\s*:\s*([^,}]+)/g)) {
        const bad = offScaleInline(prop[2]);
        if (bad.length > 0) {
          found.push(`${relative(root, file)}:${line} ${prop[0].trim()} (${bad.join(", ")})`);
        }
      }
    }
  }
  return found;
}

describe("SPACING-SCALE", () => {
  it("SPACING-SCALE no stylesheet sets a spacing value that skipped the scale", () => {
    expect(offenders()).toEqual([]);
  });

  it("SPACING-SCALE the check fails on a stylesheet that skipped the scale", () => {
    // A guard nobody has seen fail is a guard nobody should trust: plant a stylesheet inside
    // the walked tree, prove the check reports it, then take it away again.
    const dir = join(root, "apps", "customer-web", "src", "__spacing-scale-probe__");
    const file = join(dir, "probe.css");
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, ".probe {\n  padding: 24px;\n  margin: 32px;\n  gap: 120px;\n}\n", "utf8");
    try {
      const found = offenders().filter((line) => line.includes("probe.css"));
      expect(found).toHaveLength(3);
      expect(found.join("\n")).toContain("padding: 24px; (24px)");
      expect(found.join("\n")).toContain("margin: 32px; (32px)");
      expect(found.join("\n")).toContain("gap: 120px; (120px)");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("SPACING-SCALE no component sets an inline spacing value that skipped the scale", () => {
    expect(inlineOffenders()).toEqual([]);
  });

  it("SPACING-SCALE the inline check fails on a component that skipped the scale", () => {
    // Same proof as the stylesheet probe: plant a component, watch the check report it.
    const dir = join(root, "apps", "customer-web", "src", "__inline-scale-probe__");
    const file = join(dir, "probe.tsx");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      file,
      'export const Probe = () => <div style={{ padding: "9px", marginTop: 13 }} />;\n',
      "utf8",
    );
    try {
      const found = inlineOffenders().filter((line) => line.includes("probe.tsx"));
      expect(found).toHaveLength(2);
      expect(found.join("\n")).toContain("9px");
      expect(found.join("\n")).toContain("13");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("SPACING-SCALE the scale itself is the seven steps every screen reads", () => {
    const tokens = readFileSync(join(root, "packages/core/src/theme/tokens.css"), "utf8");
    for (const [step, value] of [[1, 4], [2, 8], [3, 12], [4, 16], [5, 24], [6, 32], [7, 48]] as const) {
      expect(tokens).toContain(`--space-${step}: ${value}px;`);
    }
    // One card padding at every width, and both of its ends are steps of the scale:
    // 16px on a phone, 24px on a desk.
    expect(tokens).toContain(
      "--card-pad: clamp(var(--space-4), 2vw, var(--space-5));",
    );
    expect(tokens).toContain("--section-gap: var(--space-7);");
    expect(tokens).toContain("--grid-gap: var(--space-4);");
  });
});
