import { describe, expect, it } from "vitest";
import { OrderAttempt } from "../apps/customer-web/src/features/checkout/state/order_attempt";
import type { OrderRequest } from "../apps/customer-web/src/features/checkout/data/model/requests/order_request";

/**
 * The key belongs to the attempt, not to the request.
 *
 * The API replays an answer only when the key and the body both match, and refuses a key sent
 * with a different body. So a retry after a timeout must carry the same key and the same body,
 * and a cart that changed in between is a new order with a new key.
 */
const address = {
  recipient: "Nile Smile Dental Clinic",
  phone: "+201000000000",
  country: "Egypt",
  city: "Cairo",
  district: "Maadi",
  address: "12 Nile street, Maadi",
  notes: "",
  isDefault: false,
};

const request = (quantity: number): OrderRequest => ({
  address,
  rememberAddress: false,
  paymentMethod: "COD",
  expectedGrandTotal: 125000,
  lines: [{ offerId: "offer-1", quantity }],
});

describe("CHECKOUT one attempt, one key", () => {
  it("CHECKOUT keeps the key when the same order is retried", () => {
    const attempt = new OrderAttempt(() => "key-1");
    expect(attempt.next(request(1)).key).toBe("key-1");
    // The retry after a timeout: same key, same body, so the API replays rather than orders twice.
    expect(attempt.next(request(1)).key).toBe("key-1");
  });

  it("CHECKOUT mints a new key when the order itself changed", () => {
    let minted = 0;
    const attempt = new OrderAttempt(() => `key-${++minted}`);
    expect(attempt.next(request(1)).key).toBe("key-1");
    // A different cart is a different order, and the API would refuse the old key for it.
    expect(attempt.next(request(2)).key).toBe("key-2");
  });

  it("CHECKOUT starts a new attempt after a placed order", () => {
    let minted = 0;
    const attempt = new OrderAttempt(() => `key-${++minted}`);
    attempt.next(request(1));
    attempt.reset();
    // The same order placed twice on purpose is two orders, so it cannot reuse the key.
    expect(attempt.next(request(1)).key).toBe("key-2");
  });
});
