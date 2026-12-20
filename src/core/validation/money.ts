import { z } from "zod";

/** Integer cents, the only money representation the app stores. */
export const moneySchema = z.int().min(0).max(99_999_999);

/** Parses a typed amount such as "150.50" into integer cents. */
export function parsePriceInput(value: string): number {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return 0;
  const [units, cents = ""] = value.split(".");
  return Number(units) * 100 + Number(cents.padEnd(2, "0"));
}
