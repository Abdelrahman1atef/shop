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
import { Admin } from "../apps/admin-web/src/App";
import { seededPeople } from "@shop/shared/state/session";
import { signInFor } from "./session";

/**
 * ORDER-SCREENS: the customer's order page and the staff board, driven through the store.
 *
 * These are the screens the main project's specs call for and the app did not have: a cancel
 * inside the published window (F04 FR-ORD-001), a return request with its status (F09
 * FR-RET-001/002), the supplier's return window and policy shown to the buyer, and a case with a
 * reference and a date for each action (F12 FR-WEB-SS06).
 */

/**
 * The order these screens are about is the signed-in clinic's own, so it carries that clinic's
 * number: the ownership rule compares the order's number with the session's, and a test order
 * with any other number would be another account's order and be refused on its own page.
 */
const delivery = {
  recipient: "Test",
  city: "Giza",
  district: "Dokki",
  address: "25 Sample Street",
  phone: seededPeople.customer.phone!,
  notes: "Reception",
};

/** The same person, in the shape the commands take: the number the order carries. */
const customer = { phone: delivery.phone };

function placed(date: string): Shop {
  const shop = shopSchema.parse({ ...seed(), cart: [{ id: "D101", quantity: 2 }] });
  return apply(shop, { type: "checkout", date, remember: false, delivery });
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * An order delivered two days ago, whenever the test runs.
 *
 * The delivery used to be pinned to 19 December 2026 at 12:00Z with the supplier's 14-day return
 * window, so the test was correct until 2 January 2027 at 12:00Z and failed for every run after
 * that instant, on every tree, for no reason but the clock. The dates are relative to now so the
 * window is always open and the order is still delivered.
 */
/** Delivered `days` days ago, so a test can sit inside or outside the supplier's window. */
function deliveredDaysAgo(days: number): Shop {
  const shop = placed(new Date(Date.now() - (days + 1) * DAY_MS).toISOString());
  const at = new Date(Date.now() - days * DAY_MS).toISOString();
  const id = shop.orders[0].id;
  return apply(
    apply(shop, { type: "advance", role: "admin", id, stage: "Processing", date: at }),
    { type: "advance", role: "admin", id, stage: "Shipped", date: at },
  );
}

/** Delivered two days ago: inside the supplier's 14-day return window. */
function delivered(): Shop {
  return deliveredDaysAgo(2);
}

/** Installs a snapshot the way the store reads one, then lets the app boot from it. */
function install(shop: Shop) {
  localStorage.setItem("dentora.demo.v1", JSON.stringify(shop));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
}

function mount(hash: string, App = Storefront) {
  cleanup();
  signInFor(App);
  history.replaceState(null, "", "/" + hash);
  render(<App />);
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

it("cancels an order inside the window and shows the case it opened", async () => {
  const shop = placed(new Date().toISOString());
  const id = shop.orders[0].id;
  install(shop);
  mount("#/orders/" + id);
  // The window is stated, not implied: a person is told how long the button stays.
  expect(await screen.findByText(/You can cancel this order for another/)).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
  await waitFor(async () =>
    expect(await screen.findByText("SR-" + id + "-C1")).toBeTruthy(),
  );
  expect(screen.getAllByText("Cancelled").length).toBeGreaterThan(0);
  expect(
    screen.getAllByText("The order never shipped, and the stock went back.")
      .length,
  ).toBeGreaterThan(0);
  // The stock went back to the shelf the checkout took it from.
  expect(store.snapshot().products.find((p) => p.id === "D101")!.stock).toBe(
    seed().products.find((p) => p.id === "D101")!.stock,
  );
});

it("explains a closed cancellation window instead of offering the button", async () => {
  const shop = placed("2026-12-20T10:00:00.000Z");
  install(shop);
  mount("#/orders/" + shop.orders[0].id);
  await screen.findByRole("heading", { name: /Order #/ });
  expect(screen.queryByRole("button", { name: "Cancel order" })).toBeNull();
  expect(
    await screen.findByText("The 30-minute cancellation window has closed."),
  ).toBeTruthy();
});

it("shows the supplier's return window and policy, and requests a return", async () => {
  const shop = delivered();
  const id = shop.orders[0].id;
  const item = shop.orders[0].shipments![0].items[0];
  install(shop);
  mount("#/orders/" + id);
  await screen.findByRole("heading", { name: /Order #/ });
  expect(await screen.findByText(/Returns open until/)).toBeTruthy();
  // The day count lives in one place, the window line; the policy sentence beside it does not
  // repeat it, so the two can never drift apart.
  expect(await screen.findByText(/14-day return window/)).toBeTruthy();
  expect(
    await screen.findByText("Unopened items in their original packaging."),
  ).toBeTruthy();
  expect(await screen.findByText(item.sku)).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "Request a return" }));
  fireEvent.change(await screen.findByLabelText("Quantity to return"), {
    target: { value: "1" },
  });
  fireEvent.change(await screen.findByLabelText("Reason for the return"), {
    target: { value: "Seal was broken" },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Send request" }));
  await waitFor(async () =>
    expect(await screen.findByText("SR-" + id + "-R1")).toBeTruthy(),
  );
  expect(screen.getAllByText("Requested").length).toBeGreaterThan(0);
  expect(
    store.snapshot().orders[0].shipments![0].returns[0].status,
  ).toBe("Requested");
});

it("opens a complaint case with its own reference", async () => {
  const shop = placed(new Date().toISOString());
  const id = shop.orders[0].id;
  install(shop);
  mount("#/orders/" + id);
  fireEvent.click(await screen.findByRole("button", { name: "Report a problem" }));
  fireEvent.change(await screen.findByLabelText("What went wrong?"), {
    target: { value: "The box arrived crushed" },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Send complaint" }));
  await waitFor(async () =>
    expect(await screen.findByText("SR-" + id + "-P1")).toBeTruthy(),
  );
  expect(await screen.findByText("Complaint")).toBeTruthy();
});

it("closes the return window once the supplier's window has passed, and offers no return", async () => {
  // Deliberately outside the window: delivered 30 days ago against the seeded 14-day window, so
  // this reaches the closed branch by construction rather than by the clock. It is not the
  // cancellation window - that is the 30-minute one, tested above and a different branch.
  const shop = deliveredDaysAgo(30);
  install(shop);
  mount("#/orders/" + shop.orders[0].id);
  await screen.findByRole("heading", { name: /Order #/ });
  expect(await screen.findByText(/Return window closed on/)).toBeTruthy();
  expect(screen.queryByText(/Returns open until/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Request a return" })).toBeNull();
});

it("lets staff decide a return on the order board", async () => {
  const asked = apply(delivered(), {
    type: "returnRequest",
    actor: customer,
    orderId: "1049",
    offerId: "D101@kelancare-supply",
    quantity: 1,
    reason: "Seal was broken",
    // Relative like the delivery: a fixed date would be before the shipment's delivery as soon
    // as the fixture's own dates move with the clock.
    date: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  });
  install(asked);
  mount("#/orders", Admin);
  const card = (await screen.findByText("Order #1049")).closest(".order")!;
  fireEvent.click(await within(card as HTMLElement).findByRole("button", { name: "View details" }));
  fireEvent.click(await screen.findByRole("button", { name: "Accept return" }));
  await waitFor(async () =>
    expect(
      store.snapshot().orders.find((order) => order.id === "1049")!
        .shipments![0].returns[0].status,
    ).toBe("Accepted"),
  );
  expect(await screen.findAllByText("Accepted")).toBeTruthy();
});

it("reads in Arabic", async () => {
  await i18n.changeLanguage("ar");
  const shop = delivered();
  install(shop);
  mount("#/orders/" + shop.orders[0].id);
  await screen.findByRole("heading", { name: /طلب #/ });
  expect(await screen.findByText("مساعدة بشأن هذا الطلب")).toBeTruthy();
  expect(await screen.findByRole("button", { name: "طلب إرجاع" })).toBeTruthy();
  expect(await screen.findByText(/الإرجاع متاح حتى/)).toBeTruthy();
});
