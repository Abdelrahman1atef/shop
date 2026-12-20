import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
const cards = () => document.querySelectorAll(".grid a").length;

it("CATALOG-UI filters the list, counts the result and says a filter found nothing", () => {
  render(<Storefront />);
  expect(heading()).toContain("(12)");
  expect(cards()).toBe(12);

  fireEvent.change(screen.getByLabelText("Filter by brand"), {
    target: { value: "Medesy" },
  });
  // The count is the filtered total, and it shrinks with the list.
  expect(heading()).toContain("(2)");
  expect(cards()).toBe(2);

  const min = screen.getByLabelText("Min price");
  fireEvent.change(min, { target: { value: "5000" } });
  fireEvent.blur(min);
  // A filter that matches nothing says so, and does not claim the shop is empty.
  expect(screen.getByText("No products match these filters.")).toBeTruthy();
  expect(screen.queryByText("No products found.")).toBeNull();
  expect(heading()).toContain("(0)");

  fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
  expect(heading()).toContain("(12)");
  expect(cards()).toBe(12);
});

it("CATALOG-UI offers the category filter only where the scope is not already one", () => {
  render(<Storefront />);
  expect(screen.getByLabelText("Filter by category")).toBeTruthy();
  expect(screen.getByLabelText("Filter by brand")).toBeTruthy();
  cleanup();

  history.replaceState({}, "", "/#/Instruments");
  render(<Storefront />);
  expect(screen.queryByLabelText("Filter by category")).toBeNull();
  expect(screen.getByLabelText("Filter by brand")).toBeTruthy();
});

it("CATALOG-UI sorts the list from the sort control", () => {
  render(<Storefront />);
  const prices = () =>
    [...document.querySelectorAll(".grid article, .grid a")]
      .map((node) => node.textContent ?? "")
      .join(" ");
  const before = prices();
  fireEvent.change(screen.getByLabelText("Sort by"), {
    target: { value: "Price low to high" },
  });
  expect(prices()).not.toBe(before);
  expect(useCatalogStore.getState().sort).toBe("Price low to high");
});
