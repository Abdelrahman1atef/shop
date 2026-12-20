// @vitest-environment node
import { describe, expect, it } from "vitest";
import { apply } from "@shop/shared/data/shop_commands";
import { migrate } from "@shop/shared/data/migration/migrate";
import { seed } from "@shop/shared/data/seed";
import { offerId } from "@shop/shared/domain/offers";
import {
  boughtLines,
  buyAgainLines,
  reorderLine,
  reorderPayload,
} from "@shop/shared/domain/reorder";
import type { Shop } from "@shop/shared/domain/shop";

/**
 * BUY-AGAIN: buying something again means the same offer from the same supplier.
 *
 * A product can carry several supplier offers now, so "add this product back" is not enough: the
 * line has to name the offer that was bought, and when that offer is gone the person is told
 * rather than handed another seller's listing at another price.
 */

const shop = () => migrate(seed()).shop;

function line(store: Shop, id: string) {
  const order = store.orders.find((row) => row.id === id)!;
  return { order, item: order.items[0] };
}

describe("BUY-AGAIN purchased lines", () => {
  it("BUY-AGAIN lists what was bought newest first, one entry per purchase", () => {
    const store = shop();
    const lines = boughtLines(store);
    expect(lines[0].date).toBe("2026-12-18");
    expect(lines.at(-1)!.date <= lines[0].date).toBe(true);
    const keys = lines.map((row) => row.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("BUY-AGAIN resolves the offer that was bought, and calls it gone when it is withdrawn", () => {
    const store = shop();
    const { order, item } = line(store, "1048");
    const product = store.products.find((row) => row.id === item.id)!;
    const bought = reorderLine(store, item, order.date);
    expect(bought.state).toBe("available");
    expect(bought.offerId).toBe(product.offers![0].id);
    expect(bought.supplierName).toBe("Nile Supply");

    product.offers![0].status = "Hidden";
    const withdrawn = reorderLine(store, item, order.date);
    expect(withdrawn.state).toBe("gone");
    expect(buyAgainLines(store).some((row) => row.key === withdrawn.key)).toBe(false);
  });

  it("BUY-AGAIN never rebuilds a line from a different supplier", () => {
    const store = shop();
    const { order, item } = line(store, "1048");
    const product = store.products.find((row) => row.id === item.id)!;
    product.offers!.push({
      ...product.offers![0],
      id: offerId(product.id, "nile-supply"),
      supplier: "nile-supply",
    });
    // The order line names no offer, and the product now has two sellers: it cannot be rebuilt.
    const ambiguous = reorderLine(store, { ...item, offerId: undefined }, order.date);
    expect(ambiguous.state).toBe("gone");
    expect(ambiguous.offerId).toBeUndefined();
  });
});

describe("BUY-AGAIN adding back to the cart", () => {
  it("BUY-AGAIN adds the exact offer at the quantity that was bought", () => {
    const store = shop();
    store.cart = [];
    const { order, item } = line(store, "1048");
    const bought = reorderLine(store, item, order.date);
    const next = apply(store, { type: "reorder", lines: [reorderPayload(bought)] });
    expect(next.cart).toHaveLength(1);
    expect(next.cart[0].offerId).toBe(bought.offerId);
    expect(next.cart[0].quantity).toBe(item.quantity);
    expect(next.cart[0].id).toBe(item.id);
  });

  it("BUY-AGAIN skips a line whose offer is gone and still adds the rest", () => {
    const store = shop();
    store.cart = [];
    const first = line(store, "1048");
    const second = line(store, "1047");
    const gone = reorderLine(store, first.item, first.order.date);
    store.products
      .find((row) => row.id === first.item.id)!
      .offers!.forEach((offer) => (offer.status = "Hidden"));
    const kept = reorderLine(store, second.item, second.order.date);
    const next = apply(store, {
      type: "reorder",
      lines: [reorderPayload(gone), reorderPayload(kept)],
    });
    expect(next.cart).toHaveLength(1);
    expect(next.cart[0].id).toBe(second.item.id);
    expect(next.cart[0].offerId).toBe(kept.offerId);
  });

  it("BUY-AGAIN clamps to the stock that is left rather than over-ordering", () => {
    const store = shop();
    store.cart = [];
    const { order, item } = line(store, "1048");
    const bought = reorderLine(store, item, order.date);
    store.products
      .find((row) => row.id === item.id)!
      .offers!.forEach((offer) => (offer.stock = 2));
    const next = apply(store, {
      type: "reorder",
      lines: [{ ...reorderPayload(bought), quantity: 9 }],
    });
    expect(next.cart[0].quantity).toBe(2);
  });

  it("BUY-AGAIN keeps one supplier in the cart when the admin turned mixing off", () => {
    const store = shop();
    store.settings.multiSupplierCart = false;
    store.cart = [];
    const first = line(store, "1048");
    const second = line(store, "1047");
    const kept = reorderLine(store, first.item, first.order.date);
    const other = reorderLine(store, second.item, second.order.date);
    // Two different sellers in the fixture: the second line must not join the first one's cart.
    expect(other.supplier).not.toBe(kept.supplier);
    const next = apply(store, {
      type: "reorder",
      lines: [reorderPayload(kept), reorderPayload(other)],
    });
    expect(next.cart).toHaveLength(1);
    expect(next.cart[0].offerId).toBe(kept.offerId);
  });
});
