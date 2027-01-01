import { describe, expect, it } from "vitest";
import { ok, err } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import type { ApiConsumer, RequestOptions } from "@shop/core/http/api_consumer";
import { CheckoutRemoteDataSource } from "../apps/customer-web/src/features/checkout/data/data_source/remote/checkout_remote_data_source";
import {
  orderLinesFromCart,
  outcomeOf,
} from "../apps/customer-web/src/features/checkout/data/model/requests/order_request";

/**
 * The order the client sends, and what it tells the buyer when it does not come back.
 *
 * Two things here are the difference between an order and two orders: the single unit's line has
 * no `packSize` key at all (the API's schema refuses null where the store's cart line carries it),
 * and a post that never answered is reported as unknown rather than as a failure.
 */

const address = {
  country: "Egypt",
  city: "Cairo",
  district: "Maadi",
  address: "12 Nile street, Maadi",
  phone: "+201000000000",
};

const request = {
  address,
  rememberAddress: false,
  paymentMethod: "COD" as const,
  expectedGrandTotal: 125000,
  lines: [
    { offerId: "offer-1", quantity: 1 },
    { offerId: "offer-2", packSize: 12, quantity: 2 },
  ],
};

function fakeApi(overrides: Partial<ApiConsumer> = {}) {
  const calls: { path: string; body: unknown; options?: RequestOptions }[] = [];
  const api: ApiConsumer = {
    get: () => ok(undefined as never),
    post: (path, body, _schema, options) => {
      calls.push({ path, body, options });
      return ok({ id: "order-1" } as never);
    },
    put: () => ok(undefined as never),
    patch: () => ok(undefined as never),
    delete: () => ok(undefined as never),
    ...overrides,
  };
  return { api, calls };
}

describe("CHECKOUT the order the client sends", () => {
  it("CHECKOUT leaves packSize out of a single unit's line instead of sending null", () => {
    const [single, pack] = orderLinesFromCart([
      { offerId: "offer-1", packSize: null, quantity: 1 },
      { offerId: "offer-2", packSize: 12, quantity: 2 },
    ]);
    // The key is absent, not null: that is the difference between a valid order and a 422.
    expect("packSize" in single).toBe(false);
    expect(pack.packSize).toBe(12);
    expect(single.offerId).toBe("offer-1");
  });

  it("CHECKOUT sends the idempotency key as a header, not in the body", () => {
    const { api, calls } = fakeApi();
    const source = new CheckoutRemoteDataSource(api);
    void source.place(request, "checkout-key-1");
    expect(calls).toHaveLength(1);
    expect(calls[0].path).toBe("/orders");
    expect(calls[0].options?.headers?.["idempotency-key"]).toBe("checkout-key-1");
    expect(JSON.stringify(calls[0].body)).not.toContain("checkout-key-1");
  });

  it("CHECKOUT refuses to post an order with no key at all", () => {
    const { api, calls } = fakeApi();
    const source = new CheckoutRemoteDataSource(api);
    const answer = source.place(request, "");
    expect(calls).toHaveLength(0);
    expect(answer).toMatchObject({ isErr: expect.any(Function) });
    if (answer instanceof Promise) throw new Error("place answered a promise");
    expect(answer.isErr()).toBe(true);
  });

  it("CHECKOUT treats a timeout as an unknown outcome, not as a failed order", () => {
    // A dropped connection may have reached the shop. Saying "failed" here is how a buyer orders
    // twice, so the two outcomes must not collapse.
    expect(outcomeOf(failure("network", "timeout of 15000ms exceeded")).kind).toBe("unknown");
    expect(outcomeOf(failure("unknown", "Unexpected response.")).kind).toBe("unknown");
  });

  it("CHECKOUT treats the server's own refusal as a failure the buyer can act on", () => {
    expect(outcomeOf(failure("validation", "Only cash on delivery can be chosen yet.")).kind).toBe("rejected");
    expect(outcomeOf(failure("conflict", "That request is still being processed.")).kind).toBe("rejected");
    expect(outcomeOf(failure("unavailable", "Sign in to continue.")).kind).toBe("rejected");
  });

  it("CHECKOUT answers the failure the API gave rather than inventing one", () => {
    const { api } = fakeApi({
      post: () => err(failure("validation", "lines: packSize: Too small")),
    });
    const source = new CheckoutRemoteDataSource(api);
    const answer = source.place(request, "checkout-key-2");
    if (answer instanceof Promise) throw new Error("place answered a promise");
    expect(answer.isErr() && answer.error.code).toBe("validation");
  });
});
