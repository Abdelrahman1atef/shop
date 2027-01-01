import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { err, ok } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import { useOrderPlacement } from "../apps/customer-web/src/features/checkout/state/use_order_placement";
import type { CheckoutRepository } from "../apps/customer-web/src/features/checkout/data/repo/checkout_repository";
import type { OrderRequest } from "../apps/customer-web/src/features/checkout/data/model/requests/order_request";

/**
 * The three rules that keep a buyer from paying twice: the guard is on the action, the key
 * belongs to the attempt, and the busy state ends on every path.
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

const request: OrderRequest = {
  address,
  rememberAddress: false,
  paymentMethod: "COD",
  expectedGrandTotal: 253500,
  lines: [{ offerId: "offer-1", quantity: 2 }],
};

const order = { id: "ord-1", number: "KC-1041" } as never;

function repository(place: CheckoutRepository["place"]): CheckoutRepository {
  return { quote: () => err(failure("unavailable", "no quote")), place };
}

describe("CHECKOUT placing an order", () => {
  it("CHECKOUT sends one post when the action fires twice in the same tick", async () => {
    let posts = 0;
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const repo = repository(async () => {
      posts += 1;
      await gate;
      return ok(order);
    });
    const { result } = renderHook(() => useOrderPlacement(repo));
    await act(async () => {
      // Two presses before React paints: the button's disabled state cannot stop the second.
      const first = result.current.place(request);
      const second = result.current.place(request);
      release();
      await Promise.all([first, second]);
    });
    expect(posts).toBe(1);
  });

  it("CHECKOUT retries an unknown outcome with the same key, and a changed order with a new one", async () => {
    const keys: string[] = [];
    const repo = repository(async (_request, key) => {
      keys.push(key);
      return err(failure("network", "timeout of 15000ms exceeded"));
    });
    const { result } = renderHook(() => useOrderPlacement(repo));
    await act(async () => {
      await result.current.place(request);
      await result.current.place(request);
    });
    expect(keys[0]).toBe(keys[1]);
    await act(async () => {
      await result.current.place({ ...request, expectedGrandTotal: 1 });
    });
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("CHECKOUT ends the busy state on success, refusal and a throw", async () => {
    // A rejection the placement is meant to receive. Node counts a rejected promise nobody has
    // attached to yet as an unhandled rejection and fails the whole run for it, so the promise
    // says up front that its rejection is expected - the placement still gets the rejection.
    const thrown = Promise.reject(new Error("boom"));
    thrown.catch(() => undefined);
    const answers = [
      ok(order),
      err(failure("validation", "Only cash on delivery can be chosen yet.")),
      thrown,
    ] as const;
    let index = 0;
    const repo = repository(() => answers[index++] as never);
    const { result } = renderHook(() => useOrderPlacement(repo));
    for (let attempt = 0; attempt < answers.length; attempt += 1) {
      await act(async () => {
        await result.current.place(request).catch(() => undefined);
      });
      // Not stuck on "placing": the next attempt is allowed to run.
      expect(result.current.state.status).not.toBe("placing");
    }
  });
});
