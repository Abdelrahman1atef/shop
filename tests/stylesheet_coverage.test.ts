import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * STYLESHEETS: a feature may not import another feature's stylesheet.
 *
 * Route-level code splitting gave every screen its own chunk, and with it its own CSS: a
 * stylesheet imported by one screen is no longer in the entry bundle for the others. That is
 * how checkout lost the cart's stylesheet and rendered its order summary unstyled while every
 * test still passed, because the tests assert behaviour and the bundle guard checks what ships,
 * not which chunk carries which rules.
 *
 * The rule that prevents it: styles shared by two features live outside both. A stylesheet
 * under `features/<one>/` may only be imported from `features/<one>/`; anything else belongs
 * in the app's own `src/styles/`, which every chunk can reach.
 */

const root = resolve(__dirname, "..");
const apps = ["customer-web", "admin-web", "supplier-web"];

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") return [];
      return walk(path);
    }
    return [path];
  });
}

function featureOf(path: string): string | null {
  const marker = "/src/features/";
  const index = path.indexOf(marker);
  if (index === -1) return null;
  return path.slice(index + marker.length).split("/")[0];
}

describe("STYLESHEETS a feature does not reach into another feature's stylesheet", () => {
  it("keeps shared styles outside both features that share them", () => {
    const problems: string[] = [];
    for (const app of apps) {
      const srcRoot = join(root, "apps", app, "src");
      for (const file of walk(srcRoot).filter((f) => /\.tsx?$/.test(f))) {
        const source = readFileSync(file, "utf8");
        for (const match of source.matchAll(/import\s+"([^"]+\.css)"/g)) {
          const target = resolve(dirname(file), match[1]);
          const from = featureOf(file);
          const to = featureOf(target);
          if (to && from !== to) {
            problems.push(
              `${relative(root, file)} (feature ${from ?? "app"}) imports ${relative(root, target)} (feature ${to})`,
            );
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });
});
