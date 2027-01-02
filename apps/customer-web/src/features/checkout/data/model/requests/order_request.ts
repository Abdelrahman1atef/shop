import { z } from "zod";
import { addressSchema } from "@shop/contract/identity";
import { cartLineInputSchema } from "@shop/contract/cart";
import type { Failure } from "@shop/core/result/failure";

/**
 * The order the client sends, and the two things about it that are easy to get wrong.
 *
 * `packSize` is omitted for a single unit rather than sent as null: the store's own cart line
 * carries `packSize: null` for a single unit, and the API's `cartLineInputSchema` refuses that
 * (`z.int().min(2).optional()` - absent, not null). Passing the line through unchanged would
 * fail validation on every single-unit order.
 */
export const orderRequest = z.object({
  /**
   * What this client means by an order request. The server refuses a pair that disagrees before
   * it prices anything, so a tab left open through a deploy is told to reload instead of being
   * charged a total it was never shown.
   */
  contractVersion: z.int().optional(),
  address: addressSchema,
  rememberAddress: z.boolean().default(false),
  paymentMethod: z.enum(["COD", "TRANSFER"]),
  expectedGrandTotal: z.int().nonnegative(),
  note: z.string().trim().max(300).optional(),
  lines: z.array(cartLineInputSchema).min(1).max(50),
});
export type OrderRequest = z.infer<typeof orderRequest>;

/** One cart line as the API takes it. A line with no offer cannot be ordered. */
export type CartLineLike = {
  offerId?: string | null;
  bundleId?: string | null;
  options?: Record<string, string> | null;
  packSize?: number | null;
  quantity: number;
};

export function orderLinesFromCart(lines: CartLineLike[]): OrderRequest["lines"] {
  return lines.map((line) => ({
    ...(line.offerId ? { offerId: line.offerId } : {}),
    ...(line.bundleId ? { bundleId: line.bundleId } : {}),
    ...(line.options && Object.keys(line.options).length
      ? { options: line.options }
      : {}),
    // Absent, never null: a single unit has no pack size, and the schema says so by leaving it out.
    ...(typeof line.packSize === "number" && line.packSize >= 2
      ? { packSize: line.packSize }
      : {}),
    quantity: line.quantity,
  }));
}

/**
 * What a failed order post actually tells the buyer.
 *
 * A refusal the server authored is a failure the buyer can act on: nothing was placed, and the
 * message says why. A timeout, a dropped connection, a 429 or a 5xx is not that - the request may
 * have reached the shop and the order may exist. Saying "your order failed" there is how a buyer
 * ends up ordering twice, so it is reported as unknown, and the retry that follows re-sends the
 * same idempotency key rather than starting a new order.
 */
export type OrderOutcome =
  | { kind: "rejected"; failure: Failure }
  | { kind: "unknown"; failure: Failure };

export function outcomeOf(failure: Failure): OrderOutcome {
  if (
    failure.code === "validation" ||
    failure.code === "conflict" ||
    failure.code === "versionMismatch" ||
    failure.code === "unavailable"
  )
    return { kind: "rejected", failure };
  return { kind: "unknown", failure };
}
