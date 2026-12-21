import { createCoreConfig } from "../src/config/core_config";
import { createFormatters } from "../src/config/formatters";

/**
 * The only file a new project has to edit first. Every value the base used to
 * hardcode lives here: name, storage namespace, languages, currency, endpoints.
 */
export const config = createCoreConfig({
  app: { name: "Storefront", storagePrefix: "storefront" },
  languages: {
    en: { locale: "en-US", direction: "ltr", digits: "locale" },
    ar: { locale: "ar-EG", direction: "rtl", digits: "locale" },
  },
  defaultLanguage: "en",
  currency: "USD",
  api: { baseUrl: "/api/v1", timeoutMs: 15_000, getRetries: 2 },
});

export const formatters = createFormatters(config);
