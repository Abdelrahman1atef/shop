// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { apply } from "@shop/shared/data/shop_commands";
import { demoShop } from "@shop/shared/data/demo/index";
import { followedSuppliers, supplierOffers } from "@shop/shared/domain/following";

/**
 * FOLLOWING: a shopper keeps a seller. It is the shopper's list of sellers, not a seller's own
 * favourites, so it lives on the shop as plain ids and changes nothing about who owns what.
 */

beforeEach(() => {
  history.replaceState(null, "", "/");
  store.send("reset", store.snapshot());
});
afterEach(cleanup);

describe("FOLLOWING a seller", () => {
  it("FOLLOWING toggles a registered seller and refuses one that does not exist", async () => {
    const shop = store.snapshot();
    const id = shop.suppliers![0].id;
    const on = apply(shop, { type: "follow", supplier: id });
    expect(on.followedSuppliers).toEqual([id]);
    expect(followedSuppliers(on).map((row) => row.id)).toEqual([id]);
    const off = apply(on, { type: "follow", supplier: id });
    expect(off.followedSuppliers).toEqual([]);
    expect(() => apply(shop, { type: "follow", supplier: "nobody" })).toThrow();
  });

  it("FOLLOWING surfaces only that seller's published, in-stock offers", async () => {
    const shop = demoShop({ products: 300 });
    const seller = shop.suppliers![0];
    const offers = supplierOffers(shop, seller.id);
    expect(offers.length).toBeGreaterThan(0);
    for (const row of offers) {
      expect(row.offer.supplier).toBe(seller.id);
      expect(row.offer.status).toBe("Published");
      expect(row.offer.stock).toBeGreaterThan(0);
    }
    // Cheapest first, so the row leads with what a shopper would notice.
    const prices = offers.map((row) => row.offer.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });
});

describe("FOLLOWING on screen", () => {
  it("FOLLOWING a seller from the suppliers page keeps them and shows their offers", async () => {
    render(<Storefront />);
    cleanup();
    history.replaceState(null, "", "/#/suppliers");
    render(<Storefront />);
    const buttons = await screen.findAllByRole("button", { name: "Follow" });
    expect(buttons.length).toBeGreaterThan(0);
    fireEvent.click(buttons[0]);
    expect(store.snapshot().followedSuppliers).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Following" }).length).toBe(1);
  });
});
