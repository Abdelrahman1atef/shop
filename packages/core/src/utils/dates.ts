import { createCoreConfig, type CoreConfig, type LocaleProfile } from "@shop/web-core/config/core_config";
import { createFormatters, wallClockParts, type Formatters } from "@shop/web-core/config/formatters";

/**
 * One date formatter for the three apps, and it is not written here.
 *
 * The marketplace writes a date day first: 20/12/2026 in English and ٢٠/١٢/٢٠٢٦ in Arabic. That is
 * the owner's rule, so the shape cannot come from the browser's own idea of a date. The
 * implementation lives in `@shop/web-core` (`config/formatters.ts`), which formats through the
 * platform's date formatter and fills a pattern, so there is one formatter in the codebase
 * rather than two that drift.
 *
 * This file is the adapter: it hands web-core the shop's locales, its UTC reading of a calendar
 * day, and the three patterns the product uses. Every caller keeps the signature it had.
 */

/** The shop's calendar: day first, read in UTC, in the locale's digits. */
const DAY = "dd/MM/yyyy";
const DAY_MONTH = "dd/MM";
const TIME = "HH:mm";

const config: CoreConfig = createCoreConfig({
  app: { name: "KelanCare", storagePrefix: "dentora" },
  languages: {
    "en-EG": { locale: "en-EG", direction: "ltr", digits: "locale" },
    "ar-EG": { locale: "ar-EG", direction: "rtl", digits: "locale" },
  },
  defaultLanguage: "en-EG",
  currency: "EGP",
  timeZone: "UTC",
});

const formatters = new Map<string, Formatters>();

/**
 * A formatter per locale string. A locale the config does not name is added on
 * the fly rather than silently falling back to English, so a caller that passes
 * an unexpected tag still gets that tag's digits.
 */
function formattersFor(locale: string): Formatters {
  const known = formatters.get(locale);
  if (known) return known;
  const profile: LocaleProfile = config.languages[locale] ?? { locale, direction: "ltr", digits: "locale" };
  const withLocale: CoreConfig = config.languages[locale]
    ? config
    : { ...config, languages: { ...config.languages, [locale]: profile } };
  const created = createFormatters(withLocale, locale);
  formatters.set(locale, created);
  return created;
}

/** Day, month, year: 20/12/2026, or ٢٠/١٢/٢٠٢٦ in Arabic. */
export function formatDate(value: string, locale: string): string {
  return formattersFor(locale).date(value, { pattern: DAY, timeZone: "UTC" });
}

/**
 * The wall-clock fields of a moment in a named zone.
 *
 * A rule written in local time — the store's dispatch cut-off is 15:00 in Cairo — has to read the
 * clock in that zone, and the browser's own idea of "local" is whatever the machine says. This is
 * the one place a zone is asked, so the formatters above stay the only thing that decides how a
 * date is written.
 */
export function wallClock(
  value: string,
  timeZone: string,
): { year: string; month: string; day: string; hour: string; minute: string } {
  // Latin digits, always: the dispatch rule reads this hour with `Number()`, and
  // a padded Arabic-Indic "٠٣" would parse as zero there.
  const parts = wallClockParts(value, { timeZone, locale: "en-GB", numberingSystem: "latn" });
  if (!parts) throw new RangeError(`wallClock: "${value}" is not a date.`);
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
  };
}

/** The same day without the year, for a chart axis where a full date would not fit. */
export function formatDayMonth(value: string, locale: string): string {
  return formattersFor(locale).date(value, { pattern: DAY_MONTH, timeZone: "UTC" });
}

export function formatTime(value: string, locale: string): string {
  return formattersFor(locale).date(value, { pattern: TIME, timeZone: "UTC" });
}

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const EXTENDED_ARABIC_INDIC = "۰۱۲۳۴۵۶۷۸۹";

/** The Latin digits a typed value carries, so Arabic-Indic typing reads the same. */
function latinDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (digit) => {
    const arabic = ARABIC_INDIC.indexOf(digit);
    return String(arabic >= 0 ? arabic : EXTENDED_ARABIC_INDIC.indexOf(digit));
  });
}

/** The digits of a value being typed, with the separators taken out. */
export function dateDigits(text: string): string {
  return latinDigits(text).replace(/\D/g, "").slice(0, 8);
}

/**
 * Slashes put back into a value being typed, so a phone keypad without a slash key still works:
 * 20122026 becomes 20/12/2026. The digits keep the shape they were typed in.
 */
export function groupDateDigits(text: string): string {
  const digits = Array.from(text)
    .filter((character) => /[0-9٠-٩۰-۹]/.test(character))
    .slice(0, 8);
  const grouped: string[] = [];
  digits.forEach((digit, index) => {
    if (index === 2 || index === 4) grouped.push("/");
    grouped.push(digit);
  });
  return grouped.join("");
}

/**
 * The day a typed value means, as the ISO day the store keeps, or null when it is not a day.
 *
 * 20/12/2026, ٢٠/١٢/٢٠٢٦, 20-12-2026 and 2026-12-20 all mean the same day. A date that does not
 * exist, such as 31/02/2026, comes back as null rather than sliding into March.
 *
 * Parsing stays here, beside the field that uses it: it reads what a person typed, which is the
 * reverse of formatting and needs no locale beyond the digits.
 */
export function parseDate(text: string): string | null {
  const clean = latinDigits(text).trim();
  if (!clean) return null;
  let year: number;
  let month: number;
  let day: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(clean);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    const written = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(clean);
    if (!written) return null;
    day = Number(written[1]);
    month = Number(written[2]);
    year = Number(written[3]);
  }
  const at = new Date(Date.UTC(year, month - 1, day));
  if (
    at.getUTCFullYear() !== year ||
    at.getUTCMonth() !== month - 1 ||
    at.getUTCDate() !== day
  ) {
    return null;
  }
  return (
    String(year).padStart(4, "0") +
    "-" +
    String(month).padStart(2, "0") +
    "-" +
    String(day).padStart(2, "0")
  );
}
