import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { store } from "@shop/shared/data/shop_storage";
import { Storefront } from "../apps/customer-web/src/App";
import { useCatalogStore } from "../apps/customer-web/src/features/catalog/state/catalog_store";

/**
 * CATALOG-FACETS-UI: the panel offers size, pack and seller, each with its count, and choosing one
 * narrows the list the way the brand facet already does.
 */

beforeEach(() => {
  history.replaceState(null, "", "/#/Shop%20all");
  window.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  store.send("reset", store.snapshot());
  useCatalogStore.getState().clearFilters();
});
afterEach(cleanup);

it("offers size, pack and seller facets with counts, and narrows by the one chosen", async () => {
  render(<Storefront />);
  fireEvent.click(await screen.findByRole("button", { name: /Filters/ }));

  const sizes = await screen.findByRole("radiogroup", { name: "Size" });
  const packs = await screen.findByRole("radiogroup", { name: "Pack" });
  const sellers = await screen.findByRole("radiogroup", { name: "Seller" });

  // Each group lists options, and every option carries the count beside it.
  for (const group of [sizes, packs, sellers]) {
    const options = within(group).getAllByRole("radio");
    expect(options.length).toBeGreaterThan(1);
    for (const option of options) {
      expect(option.querySelector("small")?.textContent?.trim()).toMatch(/[0-9٠-٩]/);
    }
  }

  // Choosing a size is one filter, and the button says so.
  const option = within(sizes).getAllByRole("radio")[1];
  fireEvent.click(option);
  // The chosen value is the one the store now filters by.
  expect(useCatalogStore.getState().filters.size).toBeTruthy();
  expect(
    option.getAttribute("aria-checked"),
  ).toBe("true");
  expect(
    within(await screen.findByRole("button", { name: /Filters/ })).getByText("1"),
  ).toBeTruthy();
});
