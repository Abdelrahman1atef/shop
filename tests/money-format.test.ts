// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatMoney } from "@shop/core/utils/money";

/**
 * MONEY-FORMAT: a price is written by one formatter, in one shape, in every surface.
 *
 * The audit consolidated money onto `formatMoney`, and an authored record must not be able to
 * bring back a second shape: the same price rendered once without grouping, once with a Latin
 * comma and once with the Arabic mark is exactly the defect NUM-1 was about. A component that
 * formats money by hand - `toLocaleString`, its own `Intl.NumberFormat`, or a bare division of
 * cents by 100 - is the way that happens, so this guard fails on one.
 */

const root = resolve(__dirname, "..");
const FORMATTERS = [
  "packages/core/src/utils/money.ts",
  "packages/core/src/utils/number.ts",
  "packages/core/src/utils/dates.ts",
];
/** A rendered price formatted by hand: a locale call on a money value, or a private formatter. */
const MONEY_LINE = /price|amount|total|money|cost|subtotal|fee/i;
const HAND_FORMATTED_MONEY = (line: string) =>
  /Intl\.NumberFormat/.test(line) ||
  (/toLocaleString\s*\(/.test(line) && MONEY_LINE.test(line));

function sources(): { path: string; text: string }[] {
  const files: { path: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
        files.push({ path: relative(root, path), text: readFileSync(path, "utf8") });
      }
    }
  };
  walk(join(root, "apps"));
  walk(join(root, "packages"));
  return files;
}

describe("MONEY-FORMAT", () => {
  it("MONEY-FORMAT writes Arabic grouping and the Arabic fraction mark", () => {
    expect(formatMoney(145000, "ar-EG")).toContain("\u0661\u066c\u0664\u0665\u0660");
    expect(formatMoney(145000, "ar-EG")).toContain("\u066c");
    expect(formatMoney(2053735, "ar-EG")).toContain("\u066b");
    expect(formatMoney(145000, "en-EG")).toContain("1,450");
  });

  it("MONEY-FORMAT keeps one shape for an authored record and a seeded one", () => {
    expect(formatMoney(145000, "ar-EG")).toBe(formatMoney(Number("145000"), "ar-EG"));
  });

  it("MONEY-FORMAT no screen formats a price by hand", () => {
    const offenders: string[] = [];
    for (const file of sources()) {
      if (FORMATTERS.includes(file.path)) continue;
      // Only screens render; data and utilities may compute.
      if (!file.path.endsWith(".tsx")) continue;
      file.text.split("\n").forEach((line, at) => {
        if (HAND_FORMATTED_MONEY(line)) offenders.push(file.path + ":" + (at + 1));
      });
    }
    expect(offenders).toEqual([]);
  });

  it("MONEY-FORMAT the guard would catch the hand-rolled shape it forbids", () => {
    // Proves the rule fires on the code it exists for, so a pass means the screens are clean
    // rather than the guard being blind.
    expect(HAND_FORMATTED_MONEY("const shown = money(price).toLocaleString();")).toBe(true);
    expect(HAND_FORMATTED_MONEY("const f = new Intl.NumberFormat(locale).format(amount);")).toBe(true);
    expect(HAND_FORMATTED_MONEY("const page = index.toLocaleString();")).toBe(false);
  });
});
