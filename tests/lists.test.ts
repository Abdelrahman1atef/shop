// @vitest-environment node
import { describe, expect, it } from "vitest";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
import { migrate } from "@shop/shared/data/migration/migrate";
import { seed } from "@shop/shared/data/seed";
import { shopSchema } from "@shop/shared/domain/shop";
import { listKey, listLines, listUnits, listValue } from "@shop/shared/domain/lists";

/**
 * LISTS: named purchasing lists that belong to the person and to nobody else.
 *
 * The owner's decision for this marketplace is that purchasing lists are personal: no clinic
 * accounts, no shared lists, no approval step. These tests hold the list itself to that, and hold
 * the trip into the cart to the stock that is actually there.
 */

const LIST_ID = "3f1c8a52-6f2e-4b57-9a1c-2d7e5b0c9a41";
const shop = () => migrate(seed()).shop;
const create = (store = shop(), name = "Restock") =>
  apply(store, { type: "listCreate", id: LIST_ID, name });

describe("LISTS the list itself", () => {
  it("LISTS starts empty on a store saved before lists existed", () => {
    const raw = JSON.parse(JSON.stringify(seed())) as Record<string, unknown>;
    delete raw.lists;
    expect(shopSchema.parse(raw).lists).toEqual([]);
  });

  it("LISTS is created with a name, and refuses a name already taken", () => {
    const store = create();
    expect(store.lists).toHaveLength(1);
    expect(store.lists[0].name).toBe("Restock");
    expect(store.lists[0].items).toEqual([]);
    expect(() => create(store, " restock ")).toThrow(ShopError);
    expect(() =>
      apply(store, { type: "listCreate", id: LIST_ID, name: "   " }),
    ).toThrow(ShopError);
  });

  it("LISTS adds a product once and counts the second add as more of the same", () => {
    const store = create();
    const first = apply(store, {
      type: "listAdd",
      listId: LIST_ID,
      id: "D101",
      quantity: 2,
    });
    const second = apply(first, {
      type: "listAdd",
      listId: LIST_ID,
      id: "D101",
      quantity: 3,
    });
    expect(second.lists[0].items).toHaveLength(1);
    expect(second.lists[0].items[0].quantity).toBe(5);
    expect(listUnits(second.lists[0])).toBe(5);
  });

  it("LISTS changes a quantity, and a quantity of zero takes the item off", () => {
    const store = apply(create(), {
      type: "listAdd",
      listId: LIST_ID,
      id: "D101",
      quantity: 2,
    });
    const key = listKey(store.lists[0].items[0]);
    const raised = apply(store, {
      type: "listQuantity",
      listId: LIST_ID,
      key,
      quantity: 4,
    });
    expect(raised.lists[0].items[0].quantity).toBe(4);
    const dropped = apply(raised, {
      type: "listQuantity",
      listId: LIST_ID,
      key,
      quantity: 0,
    });
    expect(dropped.lists[0].items).toEqual([]);
  });

  it("LISTS removes an item and deletes the whole list on request", () => {
    const store = apply(create(), {
      type: "listAdd",
      listId: LIST_ID,
      id: "D101",
      quantity: 1,
    });
    const key = listKey(store.lists[0].items[0]);
    const trimmed = apply(store, { type: "listRemove", listId: LIST_ID, key });
    expect(trimmed.lists[0].items).toEqual([]);
    const gone = apply(trimmed, { type: "listDelete", id: LIST_ID });
    expect(gone.lists).toEqual([]);
  });
});

describe("LISTS from the list to the cart", () => {
  it("LISTS prices what can be bought and names what cannot", () => {
    let store = create();
    store = apply(store, { type: "listAdd", listId: LIST_ID, id: "D101", quantity: 2 });
    store = apply(store, { type: "listAdd", listId: LIST_ID, id: "D102", quantity: 1 });
    const product = store.products.find((row) => row.id === "D102")!;
    product.status = "Hidden";
    const lines = listLines(store, store.lists[0]);
    expect(lines.map((line) => line.available)).toEqual([true, false]);
    expect(listValue(store, store.lists[0])).toBe(store.products.find((p) => p.id === "D101")!.price * 2);
  });

  it("LISTS sends the whole list to the cart and leaves the unavailable line behind", () => {
    let store = create();
    store.cart = [];
    store = apply(store, { type: "listAdd", listId: LIST_ID, id: "D101", quantity: 2 });
    store = apply(store, { type: "listAdd", listId: LIST_ID, id: "D102", quantity: 1 });
    store.products.find((row) => row.id === "D102")!.status = "Hidden";
    const next = apply(store, { type: "listToCart", listId: LIST_ID });
    expect(next.cart).toHaveLength(1);
    expect(next.cart[0].id).toBe("D101");
    expect(next.cart[0].quantity).toBe(2);
    // The list keeps everything on it: sending it to the cart does not clear it.
    expect(next.lists[0].items).toHaveLength(2);
  });

  it("LISTS clamps to the stock that is left rather than over-ordering", () => {
    let store = create();
    store.cart = [];
    store = apply(store, { type: "listAdd", listId: LIST_ID, id: "D101", quantity: 9 });
    const product = store.products.find((row) => row.id === "D101")!;
    product.offers!.forEach((offer) => (offer.stock = 3));
    product.stock = 3;
    const next = apply(store, { type: "listToCart", listId: LIST_ID });
    expect(next.cart[0].quantity).toBe(3);
  });
});
