// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { bundleAvailable, bundleStock } from "@shop/shared/domain/bundles";
import { demoShop } from "@shop/shared/data/demo/index";
import { bundleIndex } from "@shop/shared/domain/cart";

/**
 * KITS: a curated set sold as one unit, tagged with its academic year, built on the bundle model
 * the cart and checkout already understand rather than a second parallel one.
 */

beforeEach(() => {
  history.replaceState(null, "", "/");
  store.send("reset", store.snapshot());
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(cleanup);

describe("KITS the sets themselves", () => {
  it("KITS are seeded per academic year, one supplier each, priced as a set", async () => {
    const shop = demoShop({ products: 400 });
    const years = new Set((shop.bundles ?? []).map((kit) => kit.year));
    expect([...years].sort()).toEqual([1, 2, 3, 4]);
    for (const kit of shop.bundles ?? []) {
      expect(kit.ar).toBeTruthy();
      expect(bundleAvailable(kit, bundleIndex(shop))).toBe(true);
      expect(bundleStock(kit, bundleIndex(shop))).toBeGreaterThan(0);
      const suppliers = new Set(
        kit.components.map(
          (component) =>
            shop.products
              .flatMap((product) => product.offers ?? [])
              .find((offer) => offer.id === component.offerId)?.supplier,
        ),
      );
      expect(suppliers).toEqual(new Set([kit.supplier]));
      if (kit.original) expect(kit.original).toBeGreaterThan(kit.price);
    }
  });
});

describe("KITS on screen", () => {
  it("KITS say so plainly when a store has none, with a way out", async () => {
    render(<Storefront />);
    cleanup();
    history.replaceState(null, "", "/#/kits");
    render(<Storefront />);
    expect(
      await screen.findByRole("heading", { name: "Kits and student collections" }),
    ).toBeTruthy();
    expect(await screen.findByText("No kits yet.")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Browse products" })).toBeTruthy();
  });
});
