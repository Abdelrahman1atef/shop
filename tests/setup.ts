/**
 * The suite pins the interface language to English before any test file is imported.
 *
 * Arabic is the product's default language, so the i18next instance would start in Arabic and
 * every test written against English copy would fail. A test that is about Arabic asks for it
 * with `?lang=ar`, which the i18n entry reads before this default.
 */
if (typeof localStorage !== "undefined") {
  localStorage.setItem("dentora.language", "en");
}
