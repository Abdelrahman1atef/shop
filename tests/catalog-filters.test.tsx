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
function openFilters() {
  const toggle = screen.getByRole("button", { name: /Filters/ });
  if (toggle.getAttribute("aria-expanded") !== "true") fireEvent.click(toggle);
}
function chooseBrand(brand: string) {
  openFilters();
  fireEvent.click(screen.getByRole("radio", { name: new RegExp("^" + brand) }));
}
function chooseSort(option: string) {
  fireEvent.click(screen.getByRole("combobox", { name: "Sort by" }));
  fireEvent.click(screen.getByRole("option", { name: option }));
}

const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
const cards = () => document.querySelectorAll(".grid a").length;

it("CATALOG-UI filters the list, counts the result and says a filter found nothing", () => {
  render(<Storefront />);
  expect(heading()).toContain("(12)");
  expect(cards()).toBe(12);

  chooseBrand("Medesy");
  // The count is the filtered total, and it shrinks with the list.
  expect(heading()).toContain("(2)");
  expect(cards()).toBe(2);

  openFilters();
  const min = screen.getByLabelText("Min price");
  fireEvent.change(min, { target: { value: "5000" } });
  fireEvent.blur(min);
  // A filter that matches nothing says so, and does not claim the shop is empty.
  expect(screen.getByText("No products match these filters.")).toBeTruthy();
  expect(screen.queryByText("No products found.")).toBeNull();
  expect(heading()).toContain("(0)");

  fireEvent.click(screen.getAllByRole("button", { name: "Clear all" })[0]);
  expect(heading()).toContain("(12)");
  expect(cards()).toBe(12);
});

it("CATALOG-UI keeps the price fields and the store in step", () => {
  render(<Storefront />);
  openFilters();
  const min = screen.getByLabelText("Min price") as HTMLInputElement;
  const max = screen.getByLabelText("Max price") as HTMLInputElement;

  // A pasted separator is read, not rejected: 1,000 is a limit of 1000 EGP.
  fireEvent.change(min, { target: { value: "1,000" } });
  fireEvent.blur(min);
  expect(min.value).toBe("1000");
  expect(heading()).toContain("(8)");

  // Text with no number in it means no limit, and the field shows that.
  fireEvent.change(min, { target: { value: "abc" } });
  fireEvent.blur(min);
  expect(min.value).toBe("");
  expect(heading()).toContain("(12)");

  // Clearing from the empty panel also clears the typed numbers.
  fireEvent.change(min, { target: { value: "5000" } });
  fireEvent.blur(min);
  fireEvent.change(max, { target: { value: "10" } });
  fireEvent.blur(max);
  expect(screen.getByText("No products match these filters.")).toBeTruthy();
  const panel = document.querySelector(".state-panel.empty") as HTMLElement;
  fireEvent.click(within(panel).getByRole("button", { name: "Clear filters" }));
  expect(min.value).toBe("");
  expect(max.value).toBe("");
  expect(heading()).toContain("(12)");
  expect(cards()).toBe(12);
});

it("CATALOG-UI lands on the last page that exists instead of an empty one", () => {
  render(<Storefront />);
  expect(cards()).toBe(12);
  // The page goes stale while the screen is mounted, so the mount effect cannot be what fixes
  // it: only the clamp puts the shopper back on a page that exists.
  act(() => useCatalogStore.setState({ page: 5 }));
  expect(screen.queryByText("No products found.")).toBeNull();
  expect(screen.queryByText("No products match these filters.")).toBeNull();
  expect(heading()).toContain("(12)");
  expect(cards()).toBe(12);
  expect(useCatalogStore.getState().page).toBe(0);
});

it("CATALOG-UI offers the category filter only where the scope is not already one", () => {
  render(<Storefront />);
  openFilters();
  expect(screen.getByRole("radiogroup", { name: "Category" })).toBeTruthy();
  expect(screen.getByRole("radiogroup", { name: "Brand" })).toBeTruthy();
  cleanup();

  history.replaceState({}, "", "/#/Instruments");
  render(<Storefront />);
  openFilters();
  expect(screen.queryByRole("radiogroup", { name: "Category" })).toBeNull();
  expect(screen.getByRole("radiogroup", { name: "Brand" })).toBeTruthy();
});

it("CATALOG-UI sorts the list from the sort control", () => {
  render(<Storefront />);
  const prices = () =>
    [...document.querySelectorAll(".grid article, .grid a")]
      .map((node) => node.textContent ?? "")
      .join(" ");
  const before = prices();
  chooseSort("Price low to high");
  expect(prices()).not.toBe(before);
  expect(useCatalogStore.getState().sort).toBe("Price low to high");
});
