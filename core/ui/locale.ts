import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import ar from "./ar.json";
import marketAr from "./market-ar.json";

function language() {
  const override = new URLSearchParams(window.location.search).get("lang");
  if (override === "ar" || override === "en") return override;
  try {
    return localStorage.getItem("dentora.language") === "ar" ? "ar" : "en";
  } catch {
    return "en";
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
export function useLocale() {
  const { t, i18n } = useTranslation();
  const rtl = i18n.language === "ar";
  const locale = rtl ? "ar-EG" : "en-EG";
  return {
    t,
    rtl,
    toggle: () => switchLanguage(rtl ? "en" : "ar"),
    label: (p: { name: string; ar?: string }) => (rtl && p.ar ? p.ar : p.name),
    money: (cents: number) =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: cents % 100 ? 2 : 0,
        maximumFractionDigits: 2,
      }).format(cents / 100),
    date: (value: string) =>
      new Date(value).toLocaleDateString(locale, {
        dateStyle: "medium",
        timeZone: "UTC",
      }),
  };
}
