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
    en: { translation: {} },
    ar: { translation: { ...marketAr, ...ar } },
  },
  interpolation: { escapeValue: false },
});
/** Each app registers only its own Arabic copy, so no bundle carries another app's screens. */
export function registerArabic(resources: Record<string, string>) {
  i18n.addResourceBundle("ar", "translation", resources, true, true);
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
    date: (value: string) => formatDate(value, locale),
    dayMonth: (value: string) => formatDayMonth(value, locale),
    time: (value: string) => formatTime(value, locale),
  };
}
