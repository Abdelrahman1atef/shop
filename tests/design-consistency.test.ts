// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * DESIGN-CONSISTENCY: the rules that keep one design system from drifting back
 * into one style per screen.
 *
 * A control's box belongs to primitives.css. Any other stylesheet that sets a
 * height or a padding on `.primary`, `.secondary`, `.danger` or `.btn` is
 * inventing a size of its own, which is exactly how the screens ended up with
 * buttons at 32, 40, 44 and 54px and cards at three paddings. Screens may still
 * say where a button sits (flex, gap) and what it looks like inside (colour,
 * border, font size), but not how tall it is.
 *
 * The catalogue's own dropdown is the Select primitive, not a native <select>:
 * the browser's menu cannot carry the app's rows, radius or selected mark, and
 * a second kind of dropdown is the thing the owner asked to stop.
 */

const root = resolve(__dirname, "..");
const primitives = "packages/core/src/theme/primitives.css";

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.name === "node_modules" || entry.name === "dist") return [];
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function stylesheets(): { path: string; text: string }[] {
  const files = [
    ...walk(join(root, "apps")),
    ...walk(join(root, "packages")),
  ].filter((file) => file.endsWith(".css"));
  return files.map((file) => ({
    path: relative(root, file),
    text: readFileSync(file, "utf8"),
  }));
}

const box = /(^|[\s;{])(block-size|min-block-size|height|min-height|padding|padding-block|padding-inline)\s*:/;
const control = /\.(primary|secondary|danger|btn)\b/;

/** Every rule in a stylesheet, as {selector, body}. */
function rules(css: string) {
  const found: { selector: string; body: string }[] = [];
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    found.push({ selector: match[1]!.trim(), body: match[2] ?? "" });
  }
  return found;
}

/** Rules that give a control a box of its own. */
function sizedControls(css: string) {
  return rules(css)
    .filter((rule) => control.test(rule.selector) && box.test(rule.body))
    .map((rule) => rule.selector);
}

describe("DESIGN-CONSISTENCY one control size", () => {
  it("DESIGN-CONSISTENCY only the primitives set a control's height or padding", () => {
    const offenders: string[] = [];
    for (const sheet of stylesheets()) {
      if (sheet.path === primitives) continue;
      for (const selector of sizedControls(sheet.text)) {
        offenders.push(sheet.path + "  " + selector);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("DESIGN-CONSISTENCY the check fails on the sizes it forbids", () => {
    // The two rules this guard exists for, as they read before the pass.
    expect(
      sizedControls(".operations .primary { padding: 8px; min-height: 32px; }"),
    ).toEqual([".operations .primary"]);
    expect(
      sizedControls(".buy .primary { flex: 1; min-height: 54px; }"),
    ).toEqual([".buy .primary"]);
    // And it leaves alone what is not a size of the control.
    expect(sizedControls(".order-grid .secondary { background: var(--soft); }")).toEqual([]);
    expect(sizedControls(".hero .btn--lg { flex: 1; }")).toEqual([]);
    expect(sizedControls(".card { padding: var(--card-pad); }")).toEqual([]);
  });
});

describe("DESIGN-CONSISTENCY one dropdown", () => {
  it("DESIGN-CONSISTENCY the catalogue's sort and filters use the Select primitive", () => {
    const files = [
      "apps/customer-web/src/features/catalog/presentation/sections/CatalogToolbarSection.tsx",
      "apps/customer-web/src/features/catalog/presentation/views/CatalogView.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(join(root, file), "utf8");
      expect(source, file).not.toContain("<select");
    }
    // The sort itself lives in the view; the toolbar carries the filters.
    const view = readFileSync(join(root, files[1]!), "utf8");
    expect(view).toContain("<Select");
  });
});
