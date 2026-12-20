// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * SPACING-SCALE: every spacing declaration in the three apps reads the one scale.
 *
 * `tokens.css` holds the scale (4, 8, 12, 16, 24, 32, 48) and the layout tokens built on it
 * (`--gutter`, `--card-pad`, `--section-gap`, `--grid-gap`). A raw px value in a padding, a
 * margin or a gap is a value that skipped the scale, which is how the screens drifted apart
 * in the first place. 1px and 2px are allowed: they are hairlines and optical nudges, not
 * rhythm.
 */

const root = resolve(__dirname, "..");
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

function stylesheets(): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".css")) files.push(path);
    }
  };
  walk(join(root, "apps"));
  walk(join(root, "packages"));
  return files;
}

describe("SPACING-SCALE", () => {
  it("SPACING-SCALE no stylesheet sets a spacing value that skipped the scale", () => {
    const offenders: string[] = [];
    for (const file of stylesheets()) {
      readFileSync(file, "utf8").split("\n").forEach((line, index) => {
        const match = declaration.exec(line);
        if (!match) return;
        const value = match[2];
        if (value.includes("var(")) return;
        if (/\b(3|[4-9]\d*)px/.test(value)) {
          offenders.push(`${relative(root, file)}:${index + 1} ${line.trim()}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it("SPACING-SCALE the scale itself is the seven steps every screen reads", () => {
    const tokens = readFileSync(join(root, "packages/core/src/theme/tokens.css"), "utf8");
    for (const [step, value] of [[1, 4], [2, 8], [3, 12], [4, 16], [5, 24], [6, 32], [7, 48]] as const) {
      expect(tokens).toContain(`--space-${step}: ${value}px;`);
    }
    expect(tokens).toContain("--card-pad: var(--space-5);");
    expect(tokens).toContain("--section-gap: var(--space-7);");
    expect(tokens).toContain("--grid-gap: var(--space-4);");
  });
});
