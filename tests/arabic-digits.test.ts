// @vitest-environment node
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * AR-DIGITS: the Arabic copy this branch adds carries Arabic-Indic digits.
 *
 * The owner's rule is Arabic-Indic digits everywhere except SKUs, order numbers, shade codes,
 * wire gauges, voltages and brand names. A count, a rating, a rank, a date, a time or a
 * "fewer than five" is none of those, so a Latin digit in one of those sentences is a defect
 * that reads as a half-translated screen.
 *
 * The guard is narrow on purpose: it walks the keys this branch introduced, so the deliberate
 * Latin that already lives elsewhere (a SKU in a seeded product, a shade code) is not caught.
 * Its own self-check plants a Latin digit and proves the rule would fail on it.
 */

const root = resolve(__dirname, "..");
const bundle = (name: string): Record<string, string> =>
  JSON.parse(
    readFileSync(join(root, "packages/core/src/i18n", name), "utf8"),
  ) as Record<string, string>;

/** Every Arabic string this branch introduced. */
const ADDED: Array<[string, string]> = [
  ["ar.base.json", "Rated {{rating}} out of 5 from {{count}} reviews"],
  ["ar.base.json", "Rate this item"],
  ["ar.base.json", "Rating"],
  ["ar.base.json", "{{count}} stars"],
  ["ar.base.json", "Add a note (optional)"],
  ["ar.base.json", "Save review"],
  ["ar.base.json", "Thanks. Your review is saved."],
  ["ar.base.json", "You rated this {{count}} out of 5"],
  ["ar.base.json", "Verified purchase"],
  ["ar.base.json", "Reviews"],
  ["ar.customer.json", "Fewer than 5 left"],
  ["ar.customer.json", "No reviews yet"],
  ["ar.customer.json", "#{{rank}} in {{category}}"],
  ["ar.customer.json", "This option is out of stock. Choose another one."],
  ["ar.customer.json", "{{count}} reviews from delivered orders"],
  ["ar.customer.json", "No reviews yet. Reviews come from delivered orders."],
  ["ar.customer.json", "Order within {{time}} and it leaves on {{date}}"],
  ["ar.customer.json", "Today's dispatch has closed; the next order leaves on {{date}}"],
  ["ar.customer.json", "{{hours}} hr {{minutes}} min"],
  ["ar.customer.json", "{{minutes}} min"],
  ["ar.customer.json", "Order within {{time}} to leave today"],
  ["ar.customer.json", "Today's dispatch has closed"],
  ["ar.customer.json", "Leaves on {{date}}"],
  ["ar.customer.json", "No dispatch day"],
  ["ar.customer.json", "The courier is collected at {{hour}}:{{minute}} every day"],
  ["ar.customer.json", "Get it tomorrow"],
  ["ar.customer.json", "Only sellers that can still hand it to the courier today."],
  [
    "ar.customer.json",
    "Today's dispatch has closed. This filter opens again tomorrow morning.",
  ],
];

/** A Latin digit anywhere outside an interpolation placeholder. */
function latinDigits(value: string): string[] {
  const withoutPlaceholders = value.replace(/\{\{[^}]*\}\}/g, "");
  return withoutPlaceholders.match(/[0-9]/g) ?? [];
}

describe("AR-DIGITS the Arabic copy this branch adds", () => {
  it("AR-DIGITS every added string is registered and free of Latin digits", () => {
    const offenders: string[] = [];
    for (const [file, key] of ADDED) {
      const value = bundle(file)[key];
      if (value === undefined) {
        offenders.push(file + " has no " + key);
        continue;
      }
      if (latinDigits(value).length) offenders.push(key + " -> " + value);
    }
    expect(offenders).toEqual([]);
  });

  it("AR-DIGITS the rule fails on the shape it forbids", () => {
    // The sentence that was wrong before this guard existed: a Latin clock inside Arabic copy.
    expect(latinDigits("المندوب يمر يوميًا الساعة ١٥:00")).toEqual(["0", "0"]);
    // And it leaves a placeholder alone: the number is formatted where it is inserted.
    expect(latinDigits("اطلب خلال {{time}} ليخرج اليوم")).toEqual([]);
    expect(latinDigits("باقي أقل من ٥")).toEqual([]);
  });
});
