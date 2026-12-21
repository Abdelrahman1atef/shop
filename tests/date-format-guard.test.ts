// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * DATE-FORMAT-GUARD: one shape for a date, and one place that decides it.
 *
 * The owner's rule is that a date reads day/month/year everywhere: 20/12/2026 in English and
 * ٢٠/١٢/٢٠٢٦ in Arabic. Two things can break that rule without anyone noticing:
 *
 * 1. A native date field. The browser prints its placeholder and its value in the browser's own
 *    format, and the element's `lang` attribute does not change that, so the accounting filters
 *    showed mm/dd/yyyy inside the Arabic interface however they were marked up.
 * 2. A second formatter. A `toLocaleDateString`, a `toLocaleTimeString` or an
 *    `Intl.DateTimeFormat` written into a component is a format that answers to the browser
 *    rather than to the rule, and it drifts from the others.
 *
 * So a native date input may exist in exactly one file, the one field that puts the browser's
 * picker behind a field of our own, and a date or a time may be formatted in exactly one file,
 * `utils/dates.ts`. On the code before this pass the two checks fail: the accounting filters were
 * native fields and the order journey formatted its own time inline.
 */

const root = resolve(__dirname, "..");
const DATE_FIELD = "packages/shared/src/presentation/widgets/DateField.tsx";
/**
 * The single implementation moved into the reusable base: `@shop/web-core` owns the formatter,
 * and `packages/core/src/utils/dates.ts` is a thin adapter that hands it the shop's locales, its
 * UTC reading of a calendar day, and the three patterns the product uses. The allowlist follows
 * the implementation, so a second formatter anywhere is still a failure.
 */
const FORMATTER = "packages/web-core/src/config/formatters.ts";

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

describe("DATE-FORMAT-GUARD", () => {
  it("DATE-FORMAT-GUARD only the date field may hold a native date input", () => {
    const offenders = sources()
      .filter((file) => file.path !== DATE_FIELD)
      .filter((file) => /type=["']date["']/.test(file.text))
      .map((file) => file.path);
    expect(offenders).toEqual([]);
  });

  it("DATE-FORMAT-GUARD only the formatter may format a date or a time", () => {
    const offenders = sources()
      .filter((file) => file.path !== FORMATTER)
      .filter((file) =>
        /toLocaleDateString|toLocaleTimeString|Intl\.DateTimeFormat|dateStyle/.test(
          file.text,
        ),
      )
      .map((file) => file.path);
    expect(offenders).toEqual([]);
  });

  it("DATE-FORMAT-GUARD the guard sees the files it is guarding", () => {
    const all = sources().map((file) => file.path);
    expect(all).toContain(FORMATTER);
    expect(
      all.some((path) => path.endsWith("accounting/presentation/views/AccountingView.tsx")),
    ).toBe(true);
    expect(all.length).toBeGreaterThan(100);
  });
});
