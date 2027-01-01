import { appConfig } from "../config/app";

/**
 * Money as a person reads it. A value that is not a finite number is not money: it renders as
 * nothing rather than as "NaN", and the screen shows its own placeholder.
 */
export function formatMoney(
  cents: number,
  locale: string,
  currency: string = appConfig.currency,
): string {
  if (!Number.isFinite(cents)) return "";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function sumAmounts(
  rows: { price: number; quantity: number }[],
): number {
  return rows.reduce((sum, row) => sum + row.price * row.quantity, 0);
}
