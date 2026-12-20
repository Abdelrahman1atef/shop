import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";
import { defaultSuppliers } from "@shop/shared/domain/suppliers";
import { Storefront } from "../apps/customer-web/src/App";

/**
 * OFFER-COMPARISON: the product page is where a product's suppliers are compared (decision 8).
 *
 * The model has always had one master product with one offer per supplier, and `bestOffer` had no
 * caller. This checks that the page leads with the cheapest offer in stock, lists the others with
 * their own price, processing time and return window, and that choosing one puts that offer on the
 * cart line rather than the product's default listing.
 */

const lead = {
  id: "D101@kelancare-supply",
  productId: "D101",
  supplier: "kelancare-supply",
  price: 24500,
  stock: 10,
  sku: "KE-101-11",
  status: "Published" as const,
  version: 1,
};
const rival = {
  id: "D101@delta-dental",
  productId: "D101",
  supplier: "delta-dental",
  price: 21900,
  stock: 6,
  sku: "DE-101-42",
  status: "Published" as const,
  version: 1,
};

function shopWith(offers: (typeof lead)[]): Shop {
  const base = seed();
  return shopSchema.parse({
    ...base,
    suppliers: defaultSuppliers(),
    products: base.products.map((product) =>
      product.id === "D101" ? { ...product, offers } : product,
    ),
  });
}

function install(shop: Shop) {
  localStorage.setItem("dentora.demo.v1", JSON.stringify(shop));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
}

function mount(hash: string) {
  cleanup();
  history.replaceState(null, "", "/" + hash);
  render(<Storefront />);
}

beforeEach(() => {
  window.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  store.send("reset", store.snapshot());
});
afterEach(cleanup);

it("compares a product's suppliers and names the chosen offer on the cart line", async () => {
  install(shopWith([lead, rival]));
  mount("#/product/D101");
  expect(
    await screen.findByRole("heading", { name: "Compare suppliers" }),
  ).toBeTruthy();
  expect(screen.getAllByText("Delta Dental").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Kelancare Supply").length).toBeGreaterThan(0);
  // The cheapest offer in stock is the one the page leads with.
  expect(screen.getAllByText(rival.sku).length).toBeGreaterThan(0);
  expect(screen.getAllByText("Lowest price").length).toBeGreaterThan(0);
  // Each supplier shows its own processing time and return window.
  expect(screen.getAllByText("Ships in 3 days").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Ships in 1 day").length).toBeGreaterThan(0);
  expect(screen.getAllByText("10-day return window").length).toBeGreaterThan(0);
  expect(screen.getAllByText("14-day return window").length).toBeGreaterThan(0);
  // Choosing the other supplier moves the page onto that listing.
  fireEvent.click(screen.getByRole("button", { name: "Choose" }));
  expect(screen.getAllByText(lead.sku).length).toBeGreaterThan(0);
  const purchase = screen.getByRole("region", { name: "Product details" });
  fireEvent.click(within(purchase).getByRole("button", { name: /Add to cart/ }));
  const cart = store.snapshot().cart;
  expect(cart.some((line) => line.offerId === lead.id)).toBe(true);
});

it("shows no comparison when a product has a single listing", async () => {
  install(shopWith([lead]));
  mount("#/product/D101");
  expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Compare suppliers" })).toBeNull();
});
