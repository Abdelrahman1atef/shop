import arabic from "@shop/core/i18n/ar.base.json";

/**
 * The Arabic label for one option value, for the places that build a name outside the UI.
 *
 * The seeded catalogue composes an Arabic product name in the data layer, where there is no
 * i18next instance, so it reads the same `ar.base.json` the screens read. A value with no
 * Arabic entry (a shade code, a size, a brand) is returned unchanged, which is what the UI's
 * `t(value)` does too.
 */
export function arabicOption(value: string): string {
  const bundle = arabic as Record<string, string>;
  return bundle[value] ?? value;
}
