import { beforeEach } from "vitest";
import { forgetReads } from "@shop/core/query/read";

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

/**
 * The read-through cache is shared by every screen in a browser tab, which is what makes it
 * useful; in a test file it would carry one case's answer into the next. Each case starts with
 * an empty cache, the way it starts with an empty store.
 */
beforeEach(() => {
  forgetReads();
});
