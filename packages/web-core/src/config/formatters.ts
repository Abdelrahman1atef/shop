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
  date(value: Date | string | number, options?: FormatOptions & Intl.DateTimeFormatOptions): string;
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
      const { language, ...intl } = options ?? {};
      const target = profileOf(language);
      const date = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(date.getTime())) return "";
      return new Intl.DateTimeFormat(target.locale, {
        numberingSystem: numberingSystemOf(target.digits),
        timeZone: config.timeZone,
        ...intl,
      }).format(date);
    },
  };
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
