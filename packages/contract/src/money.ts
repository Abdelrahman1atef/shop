import { z } from "zod";

/**
 * Money is integer piastres everywhere: in the database, on the wire, and in the screens.
 *
 * The web app already stores piastres (`domain/shop.ts`), formats them in `utils/money.ts` and
 * sums them as integers. Keeping the API in the same unit removes the one conversion where two
 * systems can disagree by a piaster. The ceiling is the largest value a JS number carries
 * exactly; an amount above it is a bug, not a big order.
 */
export const MAX_MONEY = Number.MAX_SAFE_INTEGER;

export const piastres = z.int().min(0).max(MAX_MONEY);
export const positivePiastres = z.int().min(1).max(MAX_MONEY);
export const currency = z.literal("EGP");

export type Piastres = z.infer<typeof piastres>;

/** "1,234.50" or "1234.5" as typed by a person, to piastres. Never goes through a float. */
export function parseMoneyToPiastres(input: string): number | null {
  const cleaned = input.replace(/[,\s٬]/g, "").replace(/[٠-٩]/g, (digit) =>
    String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)),
  );
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, whole, fraction = ""] = match;
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(value) ? value : null;
}

/** The plain decimal string a report or a PDF prints. */
export function formatPiastres(value: number): string {
  const sign = value < 0 ? "-" : "";
  const absolute = Math.abs(value);
  return `${sign}${Math.trunc(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

/** Integer sum: the only way totals are ever computed. */
export function sumPiastres(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** A rate in basis points (1250 = 12.5%), applied with rounding half up. */
export function applyBps(amount: number, bps: number): number {
  return Math.floor((amount * bps + 5000) / 10000);
}
