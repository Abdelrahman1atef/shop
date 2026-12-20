// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { apply } from "@shop/shared/data/shop_commands";
import { afterVisit, RECENT_LIMIT, recentlyViewed } from "@shop/shared/domain/recent";

/**
 * HOME-ROWS: the home page is built from what this person did - what they opened, what they bought
 * before, and the sellers they follow - and falls back to the best-sellers block when there is no
 * history, so a first visit still fills the page.
 */

beforeEach(() => {
  history.replaceState(null, "", "/");
  store.send("reset", store.snapshot());
});
afterEach(cleanup);

function mount(hash: string) {
  cleanup();
  history.replaceState(null, "", "/" + hash);
  render(<Storefront />);
}

describe("HOME-ROWS the history itself", () => {
  it("HOME-ROWS records a visit newest first, once, and caps the list", () => {
    const shop = store.snapshot();
    const id = shop.products.find((product) => product.status === "Published")!.id;
    const once = apply(shop, { type: "view", id });
    expect(once.recentlyViewed[0]).toBe(id);
    const twice = apply(once, { type: "view", id });
    expect(twice.recentlyViewed.filter((row) => row === id)).toHaveLength(1);
    expect(afterVisit(["a", "b"], "c")).toEqual(["c", "a", "b"]);
    expect(
      afterVisit(Array.from({ length: RECENT_LIMIT }, (_, i) => "p" + i), "new"),
    ).toHaveLength(RECENT_LIMIT);
    expect(recentlyViewed(once).map((product) => product.id)).toEqual([id]);
  });

  it("HOME-ROWS does not record a product that is not on sale", () => {
    const shop = store.snapshot();
    const hidden = shop.products.find((product) => product.status !== "Published")!;
    expect(apply(shop, { type: "view", id: hidden.id }).recentlyViewed).toEqual([]);
  });
});

describe("HOME-ROWS on screen", () => {
  it("HOME-ROWS a first visit still fills the page with best sellers", () => {
    mount("");
    expect(screen.getByRole("heading", { name: "Best sellers" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Recently viewed" })).toBeNull();
  });

  it("HOME-ROWS opening a product puts it in the recently viewed row", async () => {
    mount("#/product/D101");
    await waitFor(() => expect(store.snapshot().recentlyViewed[0]).toBe("D101"));
    mount("");
    expect(screen.getByRole("heading", { name: "Recently viewed" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Best sellers" })).toBeTruthy();
  });

  it("HOME-ROWS the sellers a person follows get their own row", () => {
    const supplier = store.snapshot().suppliers![0];
    store.send({ type: "follow", supplier: supplier.id }, store.snapshot());
    mount("");
    expect(
      screen.getByRole("heading", { name: "From suppliers you follow" }),
    ).toBeTruthy();
  });
});
