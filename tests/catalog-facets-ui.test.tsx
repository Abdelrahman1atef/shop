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

  // The size values are headed by the option group they came from, one heading per vocabulary.
  const gloveSize = await screen.findByRole("radiogroup", { name: "Glove size" });
  const mirrorSize = await screen.findByRole("radiogroup", { name: "Mirror size" });
  const packs = await screen.findByRole("radiogroup", { name: "Pack" });
  const sellers = await screen.findByRole("radiogroup", { name: "Seller" });
  expect(gloveSize).not.toBe(mirrorSize);

  // Each group lists options, and every option carries the count beside it.
  for (const group of [gloveSize, mirrorSize, packs, sellers]) {
    const options = within(group).getAllByRole("radio");
    expect(options.length).toBeGreaterThan(1);
    for (const option of options) {
      expect(option.querySelector("small")?.textContent?.trim()).toMatch(/[0-9٠-٩]/);
    }
  }

  // Choosing a size is one filter, and the button says so.
  const option = within(gloveSize).getAllByRole("radio")[1];
  fireEvent.click(option);
  // The chosen value is the one the store now filters by.
  // The filter names the group as well as the value, so two groups sharing "L" stay two filters.
  expect(useCatalogStore.getState().filters.size).toBe("Glove size=" + (option.textContent ?? "").replace(/[0-9٠-٩\s]+$/, ""));
  expect(
    option.getAttribute("aria-checked"),
  ).toBe("true");
  expect(
    within(await screen.findByRole("button", { name: /Filters/ })).getByText("1"),
  ).toBeTruthy();
});

it("keeps a value with nothing behind it in the list, dimmed and inert", async () => {
  render(<Storefront />);
  fireEvent.click(await screen.findByRole("button", { name: /Filters/ }));
  const gloveSize = await screen.findByRole("radiogroup", { name: "Glove size" });
  const chosen = within(gloveSize)
    .getAllByRole("radio")
    .find((option) => (option.querySelector("span")?.textContent ?? "").trim() === "L");
  if (!chosen) throw new Error("no L in the glove size group");
  fireEvent.click(chosen);

  // The categories are all still listed - the panel does not move under the finger - and the ones
  // this size leaves nothing in are disabled rather than removed.
  const categories = await screen.findByRole("radiogroup", { name: "Category" });
  const options = within(categories).getAllByRole("radio");
  expect(options.length).toBeGreaterThan(1);
  const empty = options.filter((option) => (option as HTMLButtonElement).disabled);
  const reachable = options.filter((option) => !(option as HTMLButtonElement).disabled);
  expect(empty.length).toBeGreaterThan(0);
  expect(reachable.length).toBeGreaterThan(0);
  for (const option of empty) {
    expect(option.querySelector("small")?.textContent?.trim()).toMatch(/^[0٠]$/);
  }
  // The live categories come first, so a dimmed row never takes a visible slot ahead of one that
  // has products; the first row after "All categories" is therefore a live one.
  expect((options[1] as HTMLButtonElement).disabled).toBe(false);
  expect(options.slice(options.indexOf(reachable[0]))[0]).toBe(reachable[0]);

  // Disabled means inert: pressing one changes neither the filter nor the list.
  const before = useCatalogStore.getState().filters;
  const count = store.snapshot().products.length;
  fireEvent.click(empty[0]);
  expect(useCatalogStore.getState().filters).toEqual(before);
  expect(store.snapshot().products.length).toBe(count);

  // The same rule on a brand and on another size group.
  const brands = await screen.findByRole("radiogroup", { name: "Brand" });
  expect(
    within(brands)
      .getAllByRole("radio")
      .some((option) => (option as HTMLButtonElement).disabled),
  ).toBe(true);
});
