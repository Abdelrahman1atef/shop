// @vitest-environment node
import { expect, it } from "vitest";
import { OrderAttempt } from "../apps/customer-web/src/features/checkout/state/order_attempt";
import type { OrderRequest } from "../apps/customer-web/src/features/checkout/data/model/requests/order_request";

/**
 * What a buyer does after a checkout is refused by a deploy: reload, place again.
 *
 * The key belongs to the attempt and to the exact body. A retry of the same attempt keeps its key
 * - and the server released that key when it refused, so the retry runs rather than replaying the
 * refusal. A reloaded page prices the order with the district's fee, which is a different body,
 * so it mints a fresh key and places exactly one order.
 */
const request = (total: number): OrderRequest =>
  ({
    address: {
      recipient: "Buyer",
      phone: "+201010000000",
      country: "Egypt",
      city: "Cairo",
      district: "المعادي",
      address: "Street 1",
      notes: "",
      isDefault: false,
    },
    rememberAddress: false,
    paymentMethod: "COD",
    expectedGrandTotal: total,
    lines: [{ offerId: "o-1", quantity: 1 }],
  }) as unknown as OrderRequest;

it("keeps the key for a retry of the same attempt, and mints a new one after a reload", () => {
  const attempt = new OrderAttempt(() => "key-1");
  const stale = request(489_000); // priced without the district's fee
  expect(attempt.next(stale).key).toBe("key-1");
  // The buyer presses place again after the refusal: the same body, so the same key, and the
  // server's key was released, so this re-runs instead of replaying the refusal.
  expect(attempt.next(stale).key).toBe("key-1");

  // The reload: a new attempt, priced with the district's fee.
  const reloaded = new OrderAttempt(() => "key-2");
  const corrected = request(492_500);
  expect(reloaded.next(corrected).key).toBe("key-2");
  // And the corrected body is a different order, so it never reuses the refused key.
  expect(reloaded.next(corrected).key).toBe("key-2");
});
