import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import i18n from "i18next";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";
import { categoryRank, lowStock } from "@shop/shared/domain/availability";
import { Storefront } from "../apps/customer-web/src/App";

/**
 * URGENCY: the two signals a shopper reads before deciding — how little is left, and where the
 * listing stands in its own category. Both are facts from the catalogue's own numbers: the stock
 * on the shelf, and the units the product has sold. Neither is a number written for the badge.
 */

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

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("en");
});

it("says a shelf is nearly empty on the card, and only when it is", async () => {
  const shop = seed();
  // D108 is the one listing the sample seed leaves with four on the shelf.
  const nearly = shop.products.find((product) => product.id === "D108")!;
  expect(lowStock(nearly.stock)).toBe(true);
  install(shop);
  mount("#/" + nearly.category);
  const card = (await screen.findByRole("link", { name: new RegExp(nearly.name) })).closest(
    "article",
  )!;
  expect(await within(card).findByText("Fewer than 5 left")).toBeTruthy();
  // Only the listing that is nearly empty says so: the count on the page is the number of
  // published products in this category whose shelf holds fewer than five.
  const nearlyEmpty = shop.products.filter(
    (product) =>
      product.status === "Published" &&
      product.category === nearly.category &&
      lowStock(product.stock),
  );
  expect(screen.getAllByText("Fewer than 5 left")).toHaveLength(nearlyEmpty.length);
});

it("ranks a product inside its own category by the units it has sold", async () => {
  const shop = seed();
  const category = shop.products.find((product) => product.id === "D101")!.category;
  // The category's own numbers decide the rank: the leader by sales is first.
  shop.products = shop.products.map((product) =>
    product.category === category
      ? { ...product, sales: product.id === "D101" ? 900 : 10 }
      : product,
  );
  const parsed = shopSchema.parse(shop);
  const leader = parsed.products.find((product) => product.id === "D101")!;
  expect(categoryRank(parsed.products, leader)).toEqual({
    rank: 1,
    of: parsed.products.filter(
      (product) => product.status === "Published" && product.category === category,
    ).length,
  });
  install(parsed);
  mount("#/product/D101");
  expect(await screen.findByText("#1 in " + category)).toBeTruthy();
});

it("prints the rank in Arabic-Indic digits on an Arabic page", async () => {
  await i18n.changeLanguage("ar");
  const shop = seed();
  const category = shop.products.find((product) => product.id === "D101")!.category;
  shop.products = shop.products.map((product) =>
    product.category === category
      ? { ...product, sales: product.id === "D101" ? 900 : 10 }
      : product,
  );
  install(shopSchema.parse(shop));
  mount("#/product/D101");
  const rank = document.querySelector(".rank")!;
  // ١, not 1: the rank goes through the one number formatter, like every other count here.
  expect(rank.textContent).toContain("\u0661");
  expect(rank.textContent).not.toMatch(/[0-9]/);
});

it("prints no rank for a product that has sold nothing", async () => {
  const shop = seed();
  // Nothing sold, so there is no rank to print.
  shop.products = shop.products.map((product) =>
    product.id === "D101" ? { ...product, sales: 0 } : product,
  );
  const quiet = shop.products.find((product) => product.id === "D101")!;
  expect(categoryRank(shop.products, quiet)).toBeUndefined();
  install(shop);
  mount("#/product/" + quiet.id);
  expect(screen.queryByText(/#\d+ in /)).toBeNull();
});
