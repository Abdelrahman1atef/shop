import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import i18n from "i18next";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";
import { apply } from "@shop/shared/data/shop_commands";
import { Storefront } from "../apps/customer-web/src/App";
import { seededPeople } from "@shop/shared/state/session";
import { signInFor } from "./session";

/**
 * RATINGS-UI: the screens a review shows up on.
 *
 * A product with no reviews says so and does not print a score; a product with reviews shows the
 * mean and how many; and a buyer rates a delivered line from their own order page, after which
 * the line, the card and the product page all read the same review.
 */

/**
 * The order is the signed-in clinic's own, so it carries that clinic's number: the order page
 * refuses another account's order, and a review is written from that page.
 */
const delivery = {
  recipient: "Test",
  city: "Giza",
  district: "Dokki",
  address: "25 Sample Street",
  phone: seededPeople.customer.phone!,
  notes: "Reception",
};

function delivered(): Shop {
  const shop = shopSchema.parse({ ...seed(), cart: [{ id: "D101", quantity: 2 }] });
  const placed = apply(shop, {
    type: "checkout",
    date: "2026-12-20T10:00:00.000Z",
    remember: false,
    delivery,
  });
  const id = placed.orders[0].id;
  return apply(
    apply(placed, {
      type: "advance",
      role: "admin",
      id,
      stage: "Processing",
      date: "2026-12-20T11:00:00.000Z",
    }),
    {
      type: "advance",
      role: "admin",
      id,
      stage: "Shipped",
      date: "2026-12-20T12:00:00.000Z",
    },
  );
}

/** Installs a snapshot the way the store reads one, then lets the app boot from it. */
function install(shop: Shop) {
  localStorage.setItem("dentora.demo.v1", JSON.stringify(shop));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
}

function mount(hash: string) {
  cleanup();
  signInFor(Storefront);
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

it("says a product has no reviews instead of printing a score", async () => {
  mount("#/product/D101");
  expect(await screen.findByText("No reviews yet")).toBeTruthy();
  expect(
    await screen.findByText("No reviews yet. Reviews come from delivered orders."),
  ).toBeTruthy();
  expect(screen.queryByText("Verified purchase")).toBeNull();
});

it("shows the average and the count on the card and the product page", async () => {
  const shop = delivered();
  const item = shop.orders[0].shipments![0].items[0];
  const rated = apply(shop, {
    type: "rate",
    orderId: shop.orders[0].id,
    offerId: item.offerId,
    rating: 5,
    text: "وصل بسرعة",
    date: "2026-12-21T10:00:00.000Z",
  });
  install(rated);
  mount("#/product/D101");
  // The product page: the mean, the stars and the one review behind them.
  expect(screen.getAllByText("5.0").length).toBeGreaterThan(0);
  expect(await screen.findByText("1 reviews from delivered orders")).toBeTruthy();
  expect(await screen.findByText("وصل بسرعة")).toBeTruthy();
  expect(await screen.findByText(/Verified purchase/)).toBeTruthy();
  // The same figure is on the card in the catalogue.
  cleanup();
  history.replaceState(null, "", "/#/Restorative");
  render(<Storefront />);
  const card = (await screen.findByRole("link", { name: /Filtek/ })).closest("article")!;
  expect(await within(card).findByText("5.0")).toBeTruthy();
  expect(await within(card).findByText("(1)")).toBeTruthy();
});

it("rates a delivered line from the order page, and the line then shows the rating", async () => {
  const shop = delivered();
  const id = shop.orders[0].id;
  install(shop);
  mount("#/orders/" + id);
  fireEvent.click(await screen.findByRole("button", { name: "Rate this item" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click(dialog.getByRole("radio", { name: "4 stars" }));
  fireEvent.change(dialog.getByLabelText("Add a note (optional)"), {
    target: { value: "التغليف كان ممتاز" },
  });
  fireEvent.click(dialog.getByRole("button", { name: "Save review" }));
  await waitFor(async () =>
    expect(await screen.findByText("You rated this 4 out of 5")).toBeTruthy(),
  );
  // It reached the store as a review of that line, and only that line.
  const saved = store.snapshot();
  expect(saved.reviews).toHaveLength(1);
  expect(saved.reviews[0]).toMatchObject({
    orderId: id,
    rating: 4,
    text: "التغليف كان ممتاز",
  });
  // The same order cannot be rated twice from the same line.
  expect(screen.queryByRole("button", { name: "Rate this item" })).toBeNull();
});

it("writes the average and the count in Arabic-Indic digits on an Arabic page", async () => {
  await i18n.changeLanguage("ar");
  const shop = delivered();
  const item = shop.orders[0].shipments![0].items[0];
  install(
    apply(shop, {
      type: "rate",
      orderId: shop.orders[0].id,
      offerId: item.offerId,
      rating: 5,
      date: "2026-12-21T10:00:00.000Z",
    }),
  );
  mount("#/product/D101");
  // ٥٫٠ and (١): the Arabic decimal mark and Arabic-Indic digits, through the one formatter.
  expect(screen.getAllByText("٥٫٠").length).toBeGreaterThan(0);
  expect(await screen.findByText("(١)")).toBeTruthy();
  expect(await screen.findByText("١ مراجعة من طلبات تم توصيلها")).toBeTruthy();
});

it("offers no rating on a line that has not been delivered", async () => {
  const shop = shopSchema.parse({ ...seed(), cart: [{ id: "D101", quantity: 1 }] });
  const placed = apply(shop, {
    type: "checkout",
    date: new Date().toISOString(),
    remember: false,
    delivery,
  });
  install(placed);
  mount("#/orders/" + placed.orders[0].id);
  // The order is still being processed, so there is nothing to rate yet.
  expect((await screen.findAllByText("Processing")).length).toBeGreaterThan(0);
  expect(screen.queryByRole("button", { name: "Rate this item" })).toBeNull();
});
