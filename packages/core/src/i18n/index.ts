import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import ar from "./ar.base.json";
import marketAr from "./market-ar.json";
import { formatMoney } from "../utils/money";
import { formatDate, formatDayMonth, formatTime } from "../utils/dates";
import { formatNumber } from "../utils/number";
import { appConfig } from "../config/app";

function language() {
  const override = new URLSearchParams(window.location.search).get("lang");
  if (override === "ar" || override === "en") return override;
  // Arabic is the primary language of the marketplace, so it is the default a first visit
  // gets. English is what a person chooses, not what they fall into.
  try {
    return localStorage.getItem("dentora.language") === "en" ? "en" : "ar";
  } catch {
    return "ar";
  }
}
i18n.on("languageChanged", (lang) => {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
});
function switchLanguage(lang: "ar" | "en") {
  const url = new URL(window.location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.delete("lang");
    window.history.replaceState(window.history.state, "", url);
  }
  try {
    localStorage.setItem("dentora.language", lang);
  } catch {
    /* Memory only */
  }
  return i18n.changeLanguage(lang);
}
void i18n.use(initReactI18next).init({
  lng: language(),
  fallbackLng: "en",
  keySeparator: false,
  resources: {
    en: {
      translation: {
        // Plural families carry a form suffix, so the key cannot be the English sentence the
        // way every other key is. These are the only English strings in the bundle.
        "Ships in {{count}} days_zero": "Ships in {{count}} days",
        "Ships in {{count}} days_one": "Ships in 1 day",
        "Ships in {{count}} days_two": "Ships in two days",
        "Ships in {{count}} days_few": "Ships in {{count}} days",
        "Ships in {{count}} days_many": "Ships in {{count}} days",
        "Ships in {{count}} days_other": "Ships in {{count}} days",
        "Ships in {{count}} working days_zero": "Ships in {{count}} working days",
        "Ships in {{count}} working days_one": "Ships in 1 working day",
        "Ships in {{count}} working days_two": "Ships in two working days",
        "Ships in {{count}} working days_few": "Ships in {{count}} working days",
        "Ships in {{count}} working days_many": "Ships in {{count}} working days",
        "Ships in {{count}} working days_other": "Ships in {{count}} working days",
        "Returns within {{count}} days_zero": "Returns within {{count}} days",
        "Returns within {{count}} days_one": "Returns within 1 day",
        "Returns within {{count}} days_two": "Returns within two days",
        "Returns within {{count}} days_few": "Returns within {{count}} days",
        "Returns within {{count}} days_many": "Returns within {{count}} days",
        "Returns within {{count}} days_other": "Returns within {{count}} days",
        "Prepares in {{count}} working days_zero": "Prepares in {{count}} working days",
        "Prepares in {{count}} working days_one": "Prepares in 1 working day",
        "Prepares in {{count}} working days_two": "Prepares in two working days",
        "Prepares in {{count}} working days_few": "Prepares in {{count}} working days",
        "Prepares in {{count}} working days_many": "Prepares in {{count}} working days",
        "Prepares in {{count}} working days_other": "Prepares in {{count}} working days",
      },
    },
    ar: { translation: { ...marketAr, ...ar } },
  },
  interpolation: { escapeValue: false },
});
/** Each app registers only its own Arabic copy, so no bundle carries another app's screens. */
export function registerArabic(resources: Record<string, string>) {
  i18n.addResourceBundle("ar", "translation", resources, true, true);
}

/**
 * The Arabic plural category a count falls in.
 *
 * Arabic has six: zero, one, two, a few (3-10), many (11-99) and other (100+). English has two.
 * `Intl.PluralRules` is the authority for both, so no screen tests `count === 1` and calls the
 * rest "days": "يومان" for two and "يومًا" for eleven are not the same word as "أيام".
 */
export function pluralCategory(language: string, count: number): Intl.LDMLPluralRule {
  return new Intl.PluralRules(language).select(count);
}

/**
 * A counted noun in the form its number asks for.
 *
 * The key names a family and the form is appended to it, so a bundle carries
 * `ships_in_one`, `ships_in_two`, `ships_in_few`, `ships_in_many`, `ships_in_other` and
 * `ships_in_zero`. English has no bundle of its own: the key text is the English sentence, so
 * `ships_in_few` renders as "Ships in {{count}} days" there and the interpolation still runs.
 */
export function pluralText(
  t: (key: string, options?: Record<string, unknown>) => string,
  language: string,
  family: string,
  count: number,
  values: Record<string, unknown> = {},
): string {
  return t(`${family}_${pluralCategory(language, count)}`, { count, ...values });
}

export function useLocale() {
  const { t, i18n } = useTranslation();
  const rtl = i18n.language === "ar";
  const locale = rtl ? appConfig.locale.ar : appConfig.locale.en;
  return {
    t,
    rtl,
    language: i18n.language,
    locale,
    toggle: () => switchLanguage(rtl ? "en" : "ar"),
    label: (p: { name: string; ar?: string }) => (rtl && p.ar ? p.ar : p.name),
    money: (cents: number) => formatMoney(cents, locale),
    number: (value: number) => formatNumber(value, locale),
    /** A counted noun in the right Arabic form, with the digits formatted for the language. */
    plural: (family: string, count: number) =>
      pluralText(t, i18n.language, family, count, {
        count: formatNumber(count, locale),
      }),
    date: (value: string) => formatDate(value, locale),
    dayMonth: (value: string) => formatDayMonth(value, locale),
    time: (value: string) => formatTime(value, locale),
  };
}
