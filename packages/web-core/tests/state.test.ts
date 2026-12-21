import { describe, expect, it } from "vitest";
import { createStore, shallowEqual } from "../src/state/store";
import { createMemo, deriveTotals, derived, derivedFrom } from "../src/state/derived";
import { createPanelStore, closePanel, openPanel } from "../src/state/ui_state";
import { allowedHome, assertHome, policyTable } from "../src/state/policy";

describe("store", () => {
  it("compares by reference by default, so a new object is a new value", () => {
    const store = createStore({ count: 0 });
    let notifications = 0;
    store.subscribe(() => (notifications += 1));
    const same = { count: 0 };
    store.set(same);
    store.set(same);
    expect(notifications).toBe(1);
  });

  it("stays quiet on an equal write when told to compare shallowly", () => {
    const store = createStore({ count: 0 }, { equals: shallowEqual });
    let notifications = 0;
    store.subscribe(() => (notifications += 1));
    store.set({ count: 0 });
    expect(notifications).toBe(0);
    store.set({ count: 1 });
    expect(notifications).toBe(1);
  });

  it("updates immutably from the current value", () => {
    const store = createStore({ lines: [1, 2] });
    const before = store.get();
    store.set((current) => ({ lines: [...current.lines, 3] }));
    expect(before.lines).toEqual([1, 2]);
    expect(store.get().lines).toEqual([1, 2, 3]);
  });

  it("freezes values when asked, so a mutation throws instead of drifting", () => {
    const store = createStore({ lines: [1] }, { freeze: true });
    expect(() => {
      (store.get().lines as number[]).push(2);
    }).toThrow();
  });

  it("re-renders a selector only when its slice changed", () => {
    const store = createStore({ count: 0, other: 0 });
    let seen = 0;
    store.select((value) => value.count).subscribe(() => (seen += 1));
    store.set({ count: 0, other: 1 });
    expect(seen).toBe(0);
    store.set({ count: 1, other: 1 });
    expect(seen).toBe(1);
  });

  it("compares objects shallowly when told to", () => {
    const store = createStore({ a: 1 }, { equals: shallowEqual });
    let notifications = 0;
    store.subscribe(() => (notifications += 1));
    store.set({ a: 1 });
    expect(notifications).toBe(0);
  });

  it("resets to the initial value", () => {
    const store = createStore(0);
    store.set(5);
    store.reset();
    expect(store.get()).toBe(0);
  });
});

describe("derived state", () => {
  it("computes a slice from the store instead of storing a second copy", () => {
    const store = createStore({ lines: [{ unitMinor: 1000, quantity: 2 }] });
    const total = derived(store, (value) => value.lines.reduce((sum, line) => sum + line.unitMinor * line.quantity, 0));
    expect(total.get()).toBe(2000);
    store.set({ lines: [{ unitMinor: 1000, quantity: 3 }] });
    expect(total.get()).toBe(3000);
  });

  it("joins two stores", () => {
    const a = createStore(1);
    const b = createStore(2);
    const sum = derivedFrom([a, b], () => a.get() + b.get());
    expect(sum.get()).toBe(3);
    a.set(10);
    expect(sum.get()).toBe(12);
  });

  it("memoises by argument identity, per memo", () => {
    let runs = 0;
    const memo = createMemo((line: { unitMinor: number; quantity: number }) => {
      runs += 1;
      return line.unitMinor * line.quantity;
    });
    const line = { unitMinor: 500, quantity: 2 };
    expect(memo(line)).toBe(1000);
    expect(memo(line)).toBe(1000);
    expect(runs).toBe(1);
    expect(memo({ unitMinor: 500, quantity: 2 })).toBe(1000);
    expect(runs).toBe(2);
  });

  it("derives totals in minor units, never from a client-sent total", () => {
    const totals = deriveTotals({
      lines: [
        { unitMinor: 1999, quantity: 2 },
        { unitMinor: 500, quantity: 1 },
      ],
      shippingMinor: 300,
      discountMinor: 1000,
    });
    expect(totals).toEqual({ subtotal: 4498, shipping: 300, discount: 1000, total: 3798 });
  });

  it("never lets a discount push a total below zero", () => {
    expect(deriveTotals({ lines: [{ unitMinor: 100, quantity: 1 }], discountMinor: 5000 }).total).toBe(0);
  });
});

describe("ephemeral UI state", () => {
  it("opens and closes a panel without touching shared state", () => {
    const panel = createPanelStore();
    openPanel(panel, "row-7");
    expect(panel.get()).toEqual({ open: true, id: "row-7" });
    closePanel(panel);
    expect(panel.get()).toEqual({ open: false });
  });
});

describe("state policy", () => {
  it("keeps filters, sort and page in the URL", () => {
    expect(allowedHome("filter", "url")).toBe(true);
    expect(allowedHome("sort", "url")).toBe(true);
    expect(allowedHome("page", "url")).toBe(true);
    expect(allowedHome("filter", "local")).toBe(false);
  });

  it("never lets a credential or personal data reach a browser store", () => {
    expect(allowedHome("credentials", "local")).toBe(false);
    expect(allowedHome("credentials", "session")).toBe(false);
    expect(allowedHome("credentials", "memory")).toBe(false);
    expect(allowedHome("personalData", "url")).toBe(false);
    expect(() => assertHome("credentials", "local")).toThrow(/may not live in local/);
  });

  it("keeps an optimistic number out of anything that survives a reload", () => {
    expect(allowedHome("optimisticValue", "memory")).toBe(true);
    expect(allowedHome("optimisticValue", "indexeddb")).toBe(false);
  });

  it("publishes the table a reviewer can read", () => {
    const table = policyTable();
    expect(table.length).toBeGreaterThan(10);
    expect(table.every((row) => row.why.length > 20)).toBe(true);
  });
});
