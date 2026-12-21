/**
 * Everything a project used to hardcode: language, locale, currency, digit
 * shape, endpoints, timeouts and the storage namespace. The package holds no
 * shop values of its own, so the same source serves the next project too.
 */
export type Direction = "ltr" | "rtl";

/**
 * How digits are drawn. `locale` trusts Intl (ar-EG already gives ٤٬٣٨٤);
 * `latin` and `arabic-indic` force one shape regardless of locale, which is
 * what a brand or a legal requirement sometimes demands.
 */
export type DigitSet = "locale" | "latin" | "arabic-indic";

export type LocaleProfile = {
  /** A BCP-47 tag Intl understands, such as "en-GB" or "ar-EG". */
  locale: string;
  direction: Direction;
  digits?: DigitSet;
};

export type ApiConfig = {
  baseUrl: string;
  timeoutMs: number;
  /** Retries apply to idempotent requests only; see http/retry.ts. */
  getRetries: number;
  retryStatuses: readonly number[];
  retryBaseMs: number;
  retryMaxMs: number;
};

export type CoreConfig = {
  app: {
    name: string;
    /** Prefix for every storage key this app writes. */
    storagePrefix: string;
  };
  languages: Record<string, LocaleProfile>;
  defaultLanguage: string;
  currency: string;
  /** Minor units per major unit: 2 for USD and EGP, 0 for JPY. */
  currencyFractionDigits: number;
  /** IANA zone used by every date format; undefined means the device zone. */
  timeZone?: string;
  api: ApiConfig;
};

export const defaultCoreConfig: CoreConfig = {
  app: { name: "Web App", storagePrefix: "webcore" },
  languages: {
    en: { locale: "en-US", direction: "ltr", digits: "locale" },
  },
  defaultLanguage: "en",
  currency: "USD",
  currencyFractionDigits: 2,
  api: {
    baseUrl: "/api",
    timeoutMs: 15_000,
    getRetries: 2,
    retryStatuses: [429, 503],
    retryBaseMs: 150,
    retryMaxMs: 4_000,
  },
};

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Record<string, unknown> ? DeepPartial<T[K]> : T[K];
};

function merge<T extends Record<string, unknown>>(base: T, patch: DeepPartial<T>): T {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const current = out[key];
    if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      current !== null &&
      typeof current === "object" &&
      !Array.isArray(current)
    ) {
      out[key] = merge(current as Record<string, unknown>, value as DeepPartial<Record<string, unknown>>);
    } else {
      out[key] = value;
    }
  }
  return out as T;
}

/**
 * Builds the config once, at app start, and fails loudly on a config that
 * cannot work: a default language with no profile is a blank screen later.
 */
export function createCoreConfig(overrides: DeepPartial<CoreConfig> = {}): CoreConfig {
  const config = merge(defaultCoreConfig, overrides);
  const languages = Object.keys(config.languages);
  if (languages.length === 0) throw new Error("web-core: at least one language profile is required.");
  if (!config.languages[config.defaultLanguage]) {
    throw new Error(
      `web-core: defaultLanguage "${config.defaultLanguage}" has no profile (have ${languages.join(", ")}).`,
    );
  }
  if (config.api.timeoutMs <= 0) throw new Error("web-core: api.timeoutMs must be positive.");
  if (config.api.getRetries < 0) throw new Error("web-core: api.getRetries cannot be negative.");
  return config;
}

export function languageProfile(config: CoreConfig, language: string): LocaleProfile {
  const profile = config.languages[language] ?? config.languages[config.defaultLanguage];
  if (!profile) throw new Error("web-core: no usable language profile.");
  return profile;
}

/**
 * One key namespace per app, so two apps on one origin cannot read or clear
 * each other's storage.
 */
export function storageKey(config: CoreConfig, ...parts: string[]): string {
  return [config.app.storagePrefix, ...parts].join(".");
}
