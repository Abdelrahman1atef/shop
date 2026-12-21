import { describe, expect, it } from "vitest";
import { createIntentStore, retrySafe, unknownOutcome } from "../src/trust/intent";
import { assertServerTotals, findClientPricing, rejectClientPricing, stripClientPricing } from "../src/trust/totals";

function storage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

describe("intent id", () => {
  it("keeps one id per scope until it is rotated", () => {
    let counter = 0;
    const store = createIntentStore({ storage: storage(), newId: () => `id-${++counter}` });
    expect(store.current("checkout")).toBe("id-1");
    expect(store.current("checkout")).toBe("id-1");
    expect(store.rotate("checkout")).toBe("id-2");
    expect(store.current("checkout")).toBe("id-2");
  });

  it("survives a reload, which is the point of storing it", () => {
    const shared = storage();
    let counter = 0;
    const first = createIntentStore({ storage: shared, newId: () => `id-${++counter}` });
    const id = first.current("checkout");
    const second = createIntentStore({ storage: shared, newId: () => `id-${++counter}` });
    expect(second.current("checkout")).toBe(id);
  });

  it("forgets an id when the attempt is finished", () => {
    const store = createIntentStore({ storage: storage(), newId: () => "id-1" });
    store.current("checkout");
    store.clear("checkout");
    expect(store.current("checkout")).toBe("id-1");
  });

  it("reuses the same id across retries, so a repeat is recognisable", async () => {
    const seen: string[] = [];
    let attempt = 0;
    const result = await retrySafe(
      async (intentId) => {
        seen.push(intentId);
        attempt += 1;
        if (attempt < 3) throw new Error("network");
        return "ok";
      },
      { intentId: "intent-1", attempts: 3, isRetryable: () => true, wait: async () => {} },
    );
    expect(result).toBe("ok");
    expect(seen).toEqual(["intent-1", "intent-1", "intent-1"]);
  });

  it("does not retry something the caller did not mark retryable", async () => {
    let calls = 0;
    await expect(
      retrySafe(
        async () => {
          calls += 1;
          throw new Error("declined");
        },
        { intentId: "intent-1", attempts: 3, isRetryable: () => false, wait: async () => {} },
      ),
    ).rejects.toThrow("declined");
    expect(calls).toBe(1);
  });

  it("refuses to run without an id, because that is how double orders happen", async () => {
    await expect(retrySafe(async () => "x", { intentId: "" })).rejects.toThrow(/intent id/);
  });

  it("describes an unknown outcome instead of guessing success", () => {
    expect(unknownOutcome("intent-1")).toMatchObject({ code: "timeout", requestId: "intent-1" });
  });
});

describe("server totals", () => {
  it("takes the server's number", () => {
    const result = assertServerTotals({ serverTotalMinor: 4599, clientPreviewMinor: 4599 });
    expect(result.ok && result.value).toBe(4599);
  });

  it("reports a drift instead of quietly showing the preview", () => {
    const result = assertServerTotals({ serverTotalMinor: 4599, clientPreviewMinor: 4299 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("conflict");
      expect(result.error.issues?.[0]?.message).toBe("total.changed");
    }
  });

  it("allows a declared tolerance, and refuses a nonsense amount", () => {
    expect(assertServerTotals({ serverTotalMinor: 4601, clientPreviewMinor: 4599, toleranceMinor: 5 }).ok).toBe(true);
    expect(assertServerTotals({ serverTotalMinor: -1 }).ok).toBe(false);
    expect(assertServerTotals({ serverTotalMinor: 12.5 }).ok).toBe(false);
  });

  it("finds and names the pricing fields a client should not send", () => {
    const payload = { lines: [{ sku: "a", quantity: 2, price: 100 }], total: 200, note: "leave at door" };
    expect(findClientPricing(payload)).toEqual(["lines[0].price", "total"]);
    const rejected = rejectClientPricing(payload);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.error.issues?.length).toBe(2);
  });

  it("can strip those fields instead, leaving the rest untouched", () => {
    const payload = { lines: [{ sku: "a", quantity: 2, price: 100 }], total: 200, note: "x" };
    expect(stripClientPricing(payload)).toEqual({ lines: [{ sku: "a", quantity: 2 }], note: "x" });
    expect(rejectClientPricing({ lines: [{ sku: "a", quantity: 2 }] }).ok).toBe(true);
  });
});
