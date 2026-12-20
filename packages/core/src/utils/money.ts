import { appConfig } from "../config/app";

export function formatMoney(
  cents: number,
  locale: string,
  currency: string = appConfig.currency,
): string {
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
