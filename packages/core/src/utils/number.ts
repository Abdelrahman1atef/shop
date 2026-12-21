/**
 * One number formatter for the three apps.
 *
 * Counts, stock, quantities and KPI values go through this so a screen never prints a Latin
 * digit beside Arabic-Indic money: `ar-EG` gives ٤٬٣٨٤ and `en-EG` gives 4,384 for the same
 * value, and `Intl` picks the grouping and digit shape the locale actually uses.
 */
export function formatNumber(
  value: number,
  locale: string,
  digits?: { minimumFractionDigits: number; maximumFractionDigits: number },
): string {
  return new Intl.NumberFormat(locale, digits).format(value);
}
