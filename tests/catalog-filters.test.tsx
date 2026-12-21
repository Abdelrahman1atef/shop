import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { defaultSort } from "../apps/customer-web/src/features/catalog/data/model/enums/collections";
import {
  noFilters,
  useCatalogStore,
} from "../apps/customer-web/src/features/catalog/state/catalog_store";

beforeEach(() => {
  history.replaceState({}, "", "/#/Shop%20all");
  window.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  store.send("reset", store.snapshot());
  useCatalogStore.setState({
    scope: "Home",
    search: "",
    sort: defaultSort,
    filters: noFilters,
    page: 0,
  });
});
afterEach(cleanup);

/**
 * The catalogue's controls are the app's own dropdown and filter panel now, not
 * native form elements: a filter is chosen by opening the panel and pressing the
 * option, and the sort by opening the combobox and pressing the option. These
 * two helpers keep the tests reading as the shopper's actions.
 */
async function openFilters() {
  const toggle = await screen.findByRole("button", { name: /Filters/ });
  if (toggle.getAttribute("aria-expanded") !== "true") fireEvent.click(toggle);
}
async function chooseBrand(brand: string) {
  await openFilters();
  fireEvent.click(await screen.findByRole("radio", { name: new RegExp("^" + brand) }));
}
async function chooseSort(option: string) {
  fireEvent.click(await screen.findByRole("combobox", { name: "Sort by" }));
  fireEvent.click(await screen.findByRole("option", { name: option }));
}

const heading = async () => (await screen.findByRole("heading", { level: 1 })).textContent;
const cards = () => document.querySelectorAll(".grid a").length;

it("CATALOG-UI filters the list, counts the result and says a filter found nothing", async () => {
  render(<Storefront />);
  expect(await heading()).toContain("(12)");
  expect(cards()).toBe(12);
  await chooseBrand("Medesy");
  // The count is the filtered total, and it shrinks with the list.
  expect(await heading()).toContain("(2)");
  expect(cards()).toBe(2);

  await openFilters();
  const min = await screen.findByLabelText("Min price");
  fireEvent.change(min, { target: { value: "5000" } });
  fireEvent.blur(min);
  // A filter that matches nothing says so, and does not claim the shop is empty.
  expect(await screen.findByText("No products match these filters.")).toBeTruthy();
  expect(screen.queryByText("No products found.")).toBeNull();
  expect(await heading()).toContain("(0)");

  fireEvent.click(screen.getAllByRole("button", { name: "Clear all" })[0]);
  expect(await heading()).toContain("(12)");
  expect(cards()).toBe(12);
});

it("CATALOG-UI keeps the price fields and the store in step", async () => {
  render(<Storefront />);
  await openFilters();
  const min = await screen.findByLabelText("Min price") as HTMLInputElement;
  const max = await screen.findByLabelText("Max price") as HTMLInputElement;

  // A pasted separator is read, not rejected: 1,000 is a limit of 1000 EGP.
  fireEvent.change(min, { target: { value: "1,000" } });
  fireEvent.blur(min);
  expect(min.value).toBe("1000");
  expect(await heading()).toContain("(8)");

  // Text with no number in it means no limit, and the field shows that.
  fireEvent.change(min, { target: { value: "abc" } });
  fireEvent.blur(min);
  expect(min.value).toBe("");
  expect(await heading()).toContain("(12)");

  // Clearing from the empty panel also clears the typed numbers.
  fireEvent.change(min, { target: { value: "5000" } });
  fireEvent.blur(min);
  fireEvent.change(max, { target: { value: "10" } });
  fireEvent.blur(max);
  expect(await screen.findByText("No products match these filters.")).toBeTruthy();
  const panel = document.querySelector(".state-panel.empty") as HTMLElement;
  fireEvent.click(await within(panel).findByRole("button", { name: "Clear filters" }));
  expect(min.value).toBe("");
  expect(max.value).toBe("");
  expect(await heading()).toContain("(12)");
  expect(cards()).toBe(12);
});

it("CATALOG-UI lands on the last page that exists instead of an empty one", async () => {
  render(<Storefront />);
  expect(cards()).toBe(12);
  // The page goes stale while the screen is mounted, so the mount effect cannot be what fixes
  // it: only the clamp puts the shopper back on a page that exists.
  act(() => useCatalogStore.setState({ page: 5 }));
  expect(screen.queryByText("No products found.")).toBeNull();
  expect(screen.queryByText("No products match these filters.")).toBeNull();
  expect(await heading()).toContain("(12)");
  expect(cards()).toBe(12);
  expect(useCatalogStore.getState().page).toBe(0);
});

it("CATALOG-UI offers the category filter only where the scope is not already one", async () => {
  render(<Storefront />);
  await openFilters();
  expect(await screen.findByRole("radiogroup", { name: "Category" })).toBeTruthy();
  expect(await screen.findByRole("radiogroup", { name: "Brand" })).toBeTruthy();
  cleanup();

  history.replaceState({}, "", "/#/Instruments");
  render(<Storefront />);
  await openFilters();
  expect(screen.queryByRole("radiogroup", { name: "Category" })).toBeNull();
  expect(await screen.findByRole("radiogroup", { name: "Brand" })).toBeTruthy();
});

it("CATALOG-UI sorts the list from the sort control", async () => {
  render(<Storefront />);
  const prices = () =>
    [...document.querySelectorAll(".grid article, .grid a")]
      .map((node) => node.textContent ?? "")
      .join(" ");
  const before = prices();
  await chooseSort("Price low to high");
  expect(prices()).not.toBe(before);
  expect(useCatalogStore.getState().sort).toBe("Price low to high");
});
