import { languageProfile, type CoreConfig, type DigitSet } from "./core_config";

/**
 * The digit seam. Formatting goes through Intl, and the profile decides the
 * shape of the digits through Intl's own `numberingSystem` option rather than
 * by rewriting the string afterwards: string rewriting leaves the locale's
 * separators behind, which is how "4٬384" (Latin digits, Arabic thousands
 * separator) happens. This is the only place digits are chosen, so a project
 * that must print one shape everywhere changes one config value.
 */
const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const LATIN = "0123456789";

/** For text formatted outside Intl, such as a string the server sent. */
export function toDigitSet(text: string, digits: "latin" | "arabic-indic"): string {
  if (digits === "arabic-indic") {
    return text
      .replace(/[0-9]/g, (digit) => ARABIC_INDIC[Number(digit)] ?? digit)
      .replace(/,/g, "٬")
      .replace(/\./g, "٫");
  }
  return text
    .replace(/[٠-٩]/g, (digit) => LATIN[ARABIC_INDIC.indexOf(digit)] ?? digit)
    .replace(/٬/g, ",")
    .replace(/٫/g, ".");
}

function numberingSystemOf(digits: DigitSet | undefined): "latn" | "arab" | undefined {
  if (digits === "latin") return "latn";
  if (digits === "arabic-indic") return "arab";
  return undefined;
}

export type FormatOptions = { language?: string };

/**
 * A date pattern, for the one case a locale cannot express: a product rule that
 * a date reads day first in every language. Intl gives the parts in the locale's
 * own digits; the pattern decides their order. Tokens: yyyy yy MM M dd d HH H
 * mm m ss s.
 */
export type DatePatternOptions = FormatOptions & {
  pattern?: string;
  timeZone?: string;
};

export type MoneyOptions = FormatOptions & {
  currency?: string;
  /** `auto` drops ".00", `always` keeps it, `never` hides the fraction. */
  decimals?: "auto" | "always" | "never";
};

export type Formatters = {
  language: string;
  locale: string;
  direction: "ltr" | "rtl";
  number(value: number, options?: FormatOptions): string;
  money(minorUnits: number, options?: MoneyOptions): string;
  percent(ratio: number, options?: FormatOptions & { decimals?: number }): string;
  date(value: Date | string | number, options?: DatePatternOptions & Intl.DateTimeFormatOptions): string;
  /** Applies the profile's digit shape to text that was formatted elsewhere. */
  digits(text: string): string;
};

/**
 * Formatting is display-only. Money is carried as integer minor units and
 * divided here once, at the edge; no other module does that.
 */
export function createFormatters(config: CoreConfig, language?: string): Formatters {
  const chosen = language ?? config.defaultLanguage;
  const profile = languageProfile(config, chosen);

  function profileOf(forLanguage?: string) {
    return forLanguage ? languageProfile(config, forLanguage) : profile;
  }

  return {
    language: chosen,
    locale: profile.locale,
    direction: profile.direction,
    digits(text) {
      const digits = profile.digits ?? "locale";
      return digits === "locale" ? text : toDigitSet(text, digits);
    },
    number(value, options) {
      const target = profileOf(options?.language);
      return new Intl.NumberFormat(target.locale, {
        numberingSystem: numberingSystemOf(target.digits),
      }).format(value);
    },
    money(minorUnits, options) {
      const target = profileOf(options?.language);
      const fractionDigits = config.currencyFractionDigits;
      const scale = 10 ** fractionDigits;
      const safe = Number.isFinite(minorUnits) ? Math.trunc(minorUnits) : 0;
      const decimals = options?.decimals ?? "auto";
      const hasFraction = safe % scale !== 0;
      const minimumFractionDigits =
        decimals === "never" ? 0 : decimals === "always" || hasFraction ? fractionDigits : 0;
      return new Intl.NumberFormat(target.locale, {
        style: "currency",
        currency: options?.currency ?? config.currency,
        numberingSystem: numberingSystemOf(target.digits),
        minimumFractionDigits,
        maximumFractionDigits: decimals === "never" ? 0 : fractionDigits,
      }).format(safe / scale);
    },
    percent(ratio, options) {
      const target = profileOf(options?.language);
      return new Intl.NumberFormat(target.locale, {
        style: "percent",
        numberingSystem: numberingSystemOf(target.digits),
        minimumFractionDigits: options?.decimals ?? 0,
        maximumFractionDigits: options?.decimals ?? 0,
      }).format(ratio);
    },
    date(value, options) {
      const { language, pattern, timeZone, ...intl } = options ?? {};
      const target = profileOf(language);
      const date = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(date.getTime())) return "";
      const zone = timeZone ?? config.timeZone;
      if (pattern) {
        return formatPattern(date, pattern, target.locale, numberingSystemOf(target.digits), zone);
      }
      return new Intl.DateTimeFormat(target.locale, {
        numberingSystem: numberingSystemOf(target.digits),
        timeZone: zone,
        ...intl,
      }).format(date);
    },
  };
}

export type WallClock = {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
};

/**
 * The wall-clock reading of one instant in one zone, as the padded strings a
 * formatter assembles: what the calendar in that city says, not what UTC says.
 *
 * This is a base capability rather than a product rule, because every app that
 * shows a date has to answer the same question: a record stored at
 * 2026-01-01T02:30:00Z happened on 31 December in Los Angeles, and a shop that
 * prints the UTC day prints the wrong day for a third of the world's evening.
 * Reading it here means a project never constructs its own DateTimeFormat.
 */
export function wallClockParts(
  value: Date | string | number,
  options: { timeZone?: string; locale?: string; numberingSystem?: "latn" | "arab" } = {},
): WallClock | undefined {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  const format = new Intl.DateTimeFormat(options.locale ?? "en-US", {
    numberingSystem: options.numberingSystem,
    timeZone: options.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts: Record<string, string> = {};
  for (const part of format.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  return {
    year: parts.year ?? "",
    month: parts.month ?? "",
    day: parts.day ?? "",
    hour: parts.hour ?? "",
    minute: parts.minute ?? "",
    second: parts.second ?? "",
  };
}

/**
 * Fills a pattern from the wall clock's own parts, so the digits and the pad
 * width come from the locale and only the order comes from the pattern.
 */
export function formatPattern(
  date: Date,
  pattern: string,
  locale: string,
  numberingSystem: "latn" | "arab" | undefined,
  timeZone: string | undefined,
): string {
  const parts = wallClockParts(date, { locale, numberingSystem, timeZone });
  if (!parts) return "";
  const strip = (text: string) => text.replace(/^[0٠]/, "");
  const tokens: Record<string, () => string> = {
    yyyy: () => parts.year,
    yy: () => parts.year.slice(-2),
    MM: () => parts.month,
    M: () => strip(parts.month),
    dd: () => parts.day,
    d: () => strip(parts.day),
    HH: () => parts.hour,
    H: () => strip(parts.hour),
    mm: () => parts.minute,
    m: () => strip(parts.minute),
    ss: () => parts.second,
    s: () => strip(parts.second),
  };
  return pattern.replace(/yyyy|yy|MM|M|dd|d|HH|H|mm|m|ss|s/g, (token) => tokens[token]?.() ?? token);
}

/**
 * Parses typed money into integer minor units without float arithmetic on the
 * value: "19.99" is read as 19 and 99, never as 19.99 * 100.
 */
export function parseMinorUnits(input: string, fractionDigits = 2): number | undefined {
  const trimmed = input.trim().replace(/,/g, "");
  const pattern = new RegExp(`^\\d{1,12}(\\.\\d{1,${fractionDigits}})?$`);
  if (!pattern.test(trimmed)) return undefined;
  const [units = "0", fraction = ""] = trimmed.split(".");
  const scale = 10 ** fractionDigits;
  return Number(units) * scale + Number(fraction.padEnd(fractionDigits, "0") || "0");
}

/** Sums integer minor units; the only arithmetic money may go through. */
export function sumMinorUnits(rows: readonly { unitMinor: number; quantity: number }[]): number {
  let total = 0;
  for (const row of rows) total += row.unitMinor * row.quantity;
  return total;
}
