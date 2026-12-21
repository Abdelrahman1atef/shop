import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import i18n from "i18next";
import { Admin } from "../apps/admin-web/src/App";
import { Supplier } from "../apps/supplier-web/src/App";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import {
  seededPeople,
  sessionFor,
  sessionStorageKeys,
  legacySessionStorageKey,
  sessionStoreFor,
} from "@shop/shared/state/session";
import { signInAs } from "./session";

/**
 * AUTH-SHELL: guest mode to the payment step, and one debug sign-in behind every door.
 *
 * The session is a shell, so what these tests hold is behaviour, not security: a guest can shop
 * and fill a checkout but cannot place an order, the sign-in that follows finishes the same
 * order where it stands, the person stays signed in across a reload, and neither staff app
 * shows a route without a session.
 */

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });

beforeEach(() => {
  history.replaceState(null, "", "/");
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

/** Fills the checkout the way a person would, and stops before pressing the order button. */
function fillCheckout() {
  fill("Recipient name", "Guest Buyer");
  fill("Phone number", "01000000000");
  fill("Street, building and apartment", "25 Sample Street");
}

it("AUTH-SHELL lets a guest browse, fill the cart and reach the payment step", () => {
  const placed = store.snapshot().orders.length;
  render(<Storefront />);
  // Browsing, the cart and the checkout form are all open to a guest.
  click("Cart 2");
  click("Checkout");
  fillCheckout();
  expect(location.hash).toBe("#/checkout");
  expect(store.snapshot().orders).toHaveLength(placed);
});

it("AUTH-SHELL stops a guest at payment and keeps the cart and the address typed", () => {
  render(<Storefront />);
  click("Cart 2");
  click("Checkout");
  fillCheckout();
  const cart = store.snapshot().cart.length;
  const placed = store.snapshot().orders.length;
  click("Place demo order");

  // No order, and the wall: the one sign-in screen, saying it is a debug shortcut.
  expect(store.snapshot().orders).toHaveLength(placed);
  expect(screen.getByRole("heading", { name: "Log in or sign up" })).toBeTruthy();
  expect(screen.getByText(/Debug shortcut: no password/)).toBeTruthy();
  // The person never left the screen: the cart and the address they typed are still there.
  expect(store.snapshot().cart).toHaveLength(cart);
  expect(
    (screen.getByLabelText("Recipient name") as HTMLInputElement).value,
  ).toBe("Guest Buyer");
  expect(location.hash).toBe("#/checkout");
});

it("AUTH-SHELL places the guest's own order once they sign in, and records who placed it", () => {
  render(<Storefront />);
  click("Cart 2");
  click("Checkout");
  fillCheckout();
  click("Place demo order");
  click("Continue as " + seededPeople.customer.name);

  const order = store.snapshot().orders[0]!;
  // The order that goes through is the one they were filling, not a fresh one.
  expect(order.delivery?.recipient).toBe("Guest Buyer");
  expect(order.delivery?.address).toBe("25 Sample Street");
  expect(order.placedBy).toEqual({
    id: seededPeople.customer.id,
    name: seededPeople.customer.name,
    ar: seededPeople.customer.ar,
    phone: seededPeople.customer.phone,
  });
  expect(store.snapshot().cart).toHaveLength(0);
  expect(location.hash).toBe("#/orders/" + order.id);
  // The order says who placed it, and that is the person who signed in.
  expect(
    screen.getByText(new RegExp("Placed by " + seededPeople.customer.name)),
  ).toBeTruthy();
});

it("AUTH-SHELL sends a guest from the header to the sign-in screen and back where they were", () => {
  history.replaceState(null, "", "/#/cart");
  render(<Storefront />);
  // Signed out, the header carries the entry point rather than a name.
  click("Log in or sign up");
  expect(location.hash.startsWith("#/signin")).toBe(true);
  expect(screen.getByRole("heading", { name: "Log in or sign up" })).toBeTruthy();

  click("Continue as " + seededPeople.customer.name);
  // Back on the page they came from, not the home page.
  expect(location.hash).toBe("#/cart");
  expect(
    screen.getByRole("button", { name: "Account" }).textContent,
  ).toContain(seededPeople.customer.name);
});

it("AUTH-SHELL shows who is signed in and signs them out from the account panel", () => {
  signInAs("customer");
  render(<Storefront />);
  expect(
    screen.getByRole("button", { name: "Account" }).textContent,
  ).toContain(seededPeople.customer.name);

  click("Account");
  click("Sign out");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(sessionStoreFor("customer").getState().session).toBeNull();
  expect(localStorage.getItem(sessionStorageKeys.customer)).toBeNull();
  expect(screen.getByRole("button", { name: "Log in or sign up" })).toBeTruthy();
});

it("AUTH-SHELL keeps each app signed in independently and signs out only that app", () => {
  signInAs("customer");
  expect(sessionStoreFor("customer").getState().session?.role).toBe("customer");
  expect(sessionStoreFor("admin").getState().session).toBeNull();

  signInAs("admin");
  expect(sessionStoreFor("customer").getState().session?.role).toBe("customer");
  expect(sessionStoreFor("admin").getState().session?.role).toBe("admin");
  expect(localStorage.getItem(sessionStorageKeys.customer)).not.toBeNull();
  expect(localStorage.getItem(sessionStorageKeys.admin)).not.toBeNull();

  sessionStoreFor("customer").getState().signOut();
  expect(sessionStoreFor("customer").getState().session).toBeNull();
  expect(localStorage.getItem(sessionStorageKeys.customer)).toBeNull();
  expect(sessionStoreFor("admin").getState().session?.role).toBe("admin");
  expect(localStorage.getItem(sessionStorageKeys.admin)).not.toBeNull();

  signInAs("customer");
  sessionStoreFor("admin").getState().signOut();
  expect(sessionStoreFor("customer").getState().session?.role).toBe("customer");
  expect(sessionStoreFor("admin").getState().session).toBeNull();
});

it("AUTH-SHELL ignores the old shared session record instead of migrating it", async () => {
  localStorage.setItem(
    legacySessionStorageKey,
    JSON.stringify({ ...seededPeople.admin, role: "admin", signedInAt: "old" }),
  );
  vi.resetModules();
  const fresh = await import("@shop/shared/state/session");
  expect(fresh.sessionStoreFor("customer").getState().session).toBeNull();
  expect(fresh.sessionStoreFor("admin").getState().session).toBeNull();
  expect(fresh.sessionStoreFor("supplier").getState().session).toBeNull();
  expect(localStorage.getItem(legacySessionStorageKey)).not.toBeNull();
});

it("AUTH-SHELL keeps the person signed in across a reload, and ignores a damaged record", async () => {
  signInAs("customer");
  expect(JSON.parse(localStorage.getItem(sessionStorageKeys.customer)!)).toMatchObject({
    role: "customer",
    name: seededPeople.customer.name,
  });

  // A fresh load of the module is what a reload does: the session comes back from storage.
  vi.resetModules();
  const reloaded = await import("@shop/shared/state/session");
  expect(reloaded.sessionStoreFor("customer").getState().session?.name).toBe(
    seededPeople.customer.name,
  );

  // A record that cannot be read is a signed-out app, not a crash.
  localStorage.setItem(sessionStorageKeys.customer, "{not json");
  vi.resetModules();
  const damaged = await import("@shop/shared/state/session");
  expect(damaged.sessionStoreFor("customer").getState().session).toBeNull();

  // A customer record that claims to be the admin is not valid for either app's own slot.
  localStorage.setItem(
    sessionStorageKeys.customer,
    JSON.stringify({ ...seededPeople.admin, role: "admin" }),
  );
  vi.resetModules();
  const staff = await import("@shop/shared/state/session");
  expect(staff.sessionStoreFor("customer").getState().session).toBeNull();
  expect(staff.sessionStoreFor("admin").getState().session).toBeNull();
  localStorage.removeItem(sessionStorageKeys.customer);
});

it("AUTH-SHELL puts the admin sign-in screen in front of every admin route", () => {
  history.replaceState(null, "", "/#/products");
  render(<Admin />);
  expect(screen.getByRole("heading", { name: "Log in or sign up" })).toBeTruthy();
  // No route is reachable: the products screen is not mounted behind the gate.
  expect(screen.queryByRole("button", { name: "Products" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Products" })).toBeNull();

  click("Continue as " + seededPeople.admin.name);
  expect(screen.getByRole("button", { name: "Products" })).toBeTruthy();
  expect(sessionFor("admin")?.role).toBe("admin");

  // The workspace carries the way out, and the gate closes again behind it.
  click("Sign out");
  expect(screen.getByRole("heading", { name: "Log in or sign up" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Products" })).toBeNull();
});

it("AUTH-SHELL gates the supplier portal the same way, seeded to a supplier", () => {
  history.replaceState(null, "", "/#/products");
  render(<Supplier />);
  expect(screen.getByRole("heading", { name: "Log in or sign up" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Products" })).toBeNull();

  click("Continue as " + seededPeople.supplier.name);
  expect(screen.getByRole("button", { name: "Products" })).toBeTruthy();
  expect(sessionFor("supplier")?.name).toBe(seededPeople.supplier.name);
});

it("AUTH-SHELL prints the sign-in screen in Arabic, with no English inside it", async () => {
  await i18n.changeLanguage("ar");
  history.replaceState(null, "", "/#/signin");
  render(<Storefront />);
  expect(
    screen.getByRole("heading", { name: "تسجيل الدخول أو إنشاء حساب" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "المتابعة باسم " + seededPeople.customer.ar }),
  ).toBeTruthy();
  expect(screen.getByText(/اختصار تجريبي/)).toBeTruthy();
  expect(document.body.textContent).not.toContain("Debug");

  cleanup();
  render(<Admin />);
  expect(
    screen.getByRole("heading", { name: "تسجيل الدخول أو إنشاء حساب" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "المتابعة باسم " + seededPeople.admin.ar }),
  ).toBeTruthy();
});
