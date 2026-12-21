/**
 * One date formatter for the three apps.
 *
 * The marketplace writes a date day first: 20/12/2026 in English and ٢٠/١٢/٢٠٢٦ in Arabic. That
 * is the owner's rule, so the shape cannot come from the browser's own idea of a date. A browser
 * running in English prints 12/20/2026 for the same day, and a native date field prints its
 * placeholder in the browser's format whatever the page or the element says. Everything that
 * shows a date reads it from here, and the date field reads its visible text from here too.
 */

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/;
const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const EXTENDED_ARABIC_INDIC = "۰۱۲۳۴۵۶۷۸۹";

/** A number in the locale's digits, padded to the width a date segment needs. */
function pad(value: number, width: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    useGrouping: false,
    minimumIntegerDigits: width,
  }).format(value);
}

/**
 * The calendar day a record carries, read in UTC.
 *
 * A timestamp is stored in UTC, so reading it in UTC is what keeps an order placed at 23:30
 * on the same day it was placed instead of slipping to the next one.
 */
function parts(value: string): { year: number; month: number; day: number } | null {
  const match = ISO_DAY.exec(value);
  if (match) {
    return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  }
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return null;
  return {
    year: at.getUTCFullYear(),
    month: at.getUTCMonth() + 1,
    day: at.getUTCDate(),
  };
}

/** Day, month, year: 20/12/2026, or ٢٠/١٢/٢٠٢٦ in Arabic. */
export function formatDate(value: string, locale: string): string {
  const day = parts(value);
  if (!day) return "";
  return [
    pad(day.day, 2, locale),
    pad(day.month, 2, locale),
    pad(day.year, 4, locale),
  ].join("/");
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
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const found: Record<string, string> = {};
  for (const part of parts) found[part.type] = part.value;
  return found as { year: string; month: string; day: string; hour: string; minute: string };
}

/** The same day without the year, for a chart axis where a full date would not fit. */
export function formatDayMonth(value: string, locale: string): string {
  const day = parts(value);
  if (!day) return "";
  return pad(day.day, 2, locale) + "/" + pad(day.month, 2, locale);
}

export function formatTime(value: string, locale: string): string {
  return new Date(value).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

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
