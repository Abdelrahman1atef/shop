import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  setSessionTransport,
} from "@shop/shared/state/session";
import { ok, err } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import { signInAs } from "./session";

/**
 * AUTH-SHELL: guest mode to the payment step, and one debug sign-in behind every door.
 *
 * The session is a shell, so what these tests hold is behaviour, not security: a guest can shop
 * and fill a checkout but cannot place an order, the sign-in that follows finishes the same
 * order where it stands, the person stays signed in across a reload, and neither staff app
 * shows a route without a session.
 */

const click = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }));
const fill = async (name: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(name), { target: { value } });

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
async function fillCheckout() {
  await fill("Recipient name", "Guest Buyer");
  await fill("Phone number", "01000000000");
  await fill("Street, building and apartment", "25 Sample Street");
}

it("AUTH-SHELL lets a guest browse, fill the cart and reach the payment step", async () => {
  const placed = store.snapshot().orders.length;
  render(<Storefront />);
  // Browsing, the cart and the checkout form are all open to a guest.
  await click("Cart 2");
  await click("Checkout");
  await fillCheckout();
  expect(location.hash).toBe("#/checkout");
  expect(store.snapshot().orders).toHaveLength(placed);
});

it("AUTH-SHELL stops a guest at payment and keeps the cart and the address typed", async () => {
  render(<Storefront />);
  await click("Cart 2");
  await click("Checkout");
  await fillCheckout();
  const cart = store.snapshot().cart.length;
  const placed = store.snapshot().orders.length;
  await click("Place demo order");

  // No order, and the wall: the one sign-in screen, saying it is a debug shortcut.
  expect(store.snapshot().orders).toHaveLength(placed);
  expect(await screen.findByRole("heading", { name: "Log in or sign up" })).toBeTruthy();
  // The customer wall is a real form now: email and password, not the debug card.
  expect(await screen.findByLabelText("Email")).toBeTruthy();
  expect(await screen.findByLabelText("Password")).toBeTruthy();
  // The person never left the screen: the cart and the address they typed are still there.
  expect(store.snapshot().cart).toHaveLength(cart);
  expect(
    (await screen.findByLabelText("Recipient name") as HTMLInputElement).value,
  ).toBe("Guest Buyer");
  expect(location.hash).toBe("#/checkout");
});

it("AUTH-SHELL places the guest's own order once they sign in, and records who placed it", async () => {
  render(<Storefront />);
  await click("Cart 2");
  await click("Checkout");
  await fillCheckout();
  const placed = store.snapshot().orders.length;
  await click("Place demo order");
  // The wall is a real form now: signing in is what finishes the order they were placing.
  await fill("Email", "clinic@example.com");
  await fill("Password", "Clinic#2026x");
  await click("Sign in");

  await waitFor(() => expect(store.snapshot().orders).toHaveLength(placed + 1));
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
    await screen.findByText(new RegExp("Placed by " + seededPeople.customer.name)),
  ).toBeTruthy();
});

it("AUTH-SHELL sends a guest from the header to the sign-in screen and back where they were", async () => {
  history.replaceState(null, "", "/#/cart");
  render(<Storefront />);
  // Signed out, the header carries the entry point rather than a name.
  await click("Log in or sign up");
  expect(location.hash.startsWith("#/signin")).toBe(true);
  expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeTruthy();

  await fill("Email", "clinic@example.com");
  await fill("Password", "Clinic#2026x");
  await click("Sign in");
  // Back on the page they came from, not the home page. Signing in is a round trip now, so the
  // navigation follows it rather than happening with the click.
  await waitFor(() => expect(location.hash).toBe("#/cart"));
  expect(
    (await screen.findByRole("button", { name: "Account" })).textContent,
  ).toContain(seededPeople.customer.name);
});

it("AUTH-SHELL stops a sign-up whose two passwords differ, and lets it through when they match", async () => {
  history.replaceState(null, "", "/#/signup");
  render(<Storefront />);
  await fill("Name", "New Clinic");
  await fill("Email", "new@clinic.example");
  await fill("Phone number", "+201011111111");
  await fill("Password", "one");
  await fill("Confirm password", "two");
  await click("Create account");
  expect((await screen.findByRole("alert")).textContent).toContain("The passwords do not match.");
  // Nothing was sent: the person is still a guest.
  expect(sessionStoreFor("customer").getState().session).toBeNull();

  await fill("Confirm password", "one");
  await click("Create account");
  await waitFor(() => expect(sessionStoreFor("customer").getState().session).not.toBeNull());
});

it("AUTH-SHELL shows who is signed in and signs them out from the account panel", async () => {
  signInAs("customer");
  render(<Storefront />);
  expect(
    (await screen.findByRole("button", { name: "Account" })).textContent,
  ).toContain(seededPeople.customer.name);

  await click("Account");
  await click("Sign out");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(sessionStoreFor("customer").getState().session).toBeNull();
  expect(localStorage.getItem(sessionStorageKeys.customer)).toBeNull();
  expect(await screen.findByRole("button", { name: "Log in or sign up" })).toBeTruthy();
});

it("AUTH-SHELL keeps each app signed in independently and signs out only that app", async () => {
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

it("AUTH-SHELL puts the admin sign-in screen in front of every admin route", async () => {
  history.replaceState(null, "", "/#/products");
  render(<Admin />);
  expect(await screen.findByRole("heading", { name: "Log in or sign up" })).toBeTruthy();
  // No route is reachable: the products screen is not mounted behind the gate.
  expect(screen.queryByRole("button", { name: "Products" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Products" })).toBeNull();

  await click("Continue as " + seededPeople.admin.name);
  expect(await screen.findByRole("button", { name: "Products" })).toBeTruthy();
  expect(sessionFor("admin")?.role).toBe("admin");

  // The workspace carries the way out, and the gate closes again behind it.
  await click("Sign out");
  expect(await screen.findByRole("heading", { name: "Log in or sign up" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Products" })).toBeNull();
});

it("AUTH-SHELL gates the supplier portal with a real form, not the debug card", async () => {
  history.replaceState(null, "", "/#/products");
  render(<Supplier />);
  // The supplier app has no guest mode and no shortcut: the form is the gate.
  expect(await screen.findByRole("heading", { name: "Supplier sign in" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Products" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Continue as/ })).toBeNull();

  await fill("Email", "supplier@kelancare.example");
  await fill("Password", "Supplier#2026");
  await click("Sign in");
  expect(await screen.findByRole("button", { name: "Products" })).toBeTruthy();
  expect(sessionFor("supplier")?.supplierId).toBe("kelancare-supply");
});

it("AUTH-SHELL signs a supplier in with the invited email and a password, and scopes them", async () => {
  render(<Supplier />);
  // No guest mode in the supplier app: the form is the whole screen.
  expect(await screen.findByRole("heading", { name: "Supplier sign in" })).toBeTruthy();
  await fill("Email", "supplier@kelancare.example");
  await fill("Password", "Supplier#2026");
  await click("Sign in");
  expect(await screen.findByRole("button", { name: "Products" })).toBeTruthy();
  expect(sessionFor("supplier")?.supplierId).toBe("kelancare-supply");
});

it("AUTH-SHELL sends the remember-me box only when the supplier ticks it", async () => {
  const sent: Record<string, unknown>[] = [];
  // A recording transport: the screen, the store and the body it posts are real; only the wire is not.
  setSessionTransport({
    get: async () => err(failure("unavailable", "Sign in to continue.")),
    post: (async (path: string, body: unknown, schema: { parse: (value: unknown) => unknown }) => {
      // Signing out posts too, and it is not the sign-in this case is recording.
      if (path.endsWith("/auth/logout")) return ok(schema.parse({ signedOut: true }));
      sent.push(body as Record<string, unknown>);
      return ok(
        schema.parse({
          userId: "supplier-user",
          role: "supplier",
          app: "supplier",
          name: "Kelancare Supply",
          email: "supplier@kelancare.example",
          supplierId: "kelancare-supply",
          permissions: [],
          signedInAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        }),
      );
    }) as never,
    put: async () => err(failure("unavailable", "Not supported.")),
    patch: async () => err(failure("unavailable", "Not supported.")),
    delete: async () => err(failure("unavailable", "Not supported.")),
  } as never);

  render(<Supplier />);
  // The box is off when the form opens: a shared machine keeps the short session by default.
  const box = (await screen.findByLabelText("Keep me signed in on this device")) as HTMLInputElement;
  expect(box.checked).toBe(false);
  await fill("Email", "supplier@kelancare.example");
  await fill("Password", "Supplier#2026");
  await click("Sign in");
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toMatchObject({ app: "supplier", rememberMe: false });

  // Ticked, the same form asks for the long session.
  cleanup();
  sessionStoreFor("supplier").getState().signOut();
  render(<Supplier />);
  fireEvent.click(await screen.findByLabelText("Keep me signed in on this device"));
  await fill("Email", "supplier@kelancare.example");
  await fill("Password", "Supplier#2026");
  await click("Sign in");
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toMatchObject({ app: "supplier", rememberMe: true });
});

it("AUTH-SHELL gives the supplier sign-in the same frame as the customer's", async () => {
  render(<Supplier />);
  expect(await screen.findByRole("heading", { name: "Supplier sign in" })).toBeTruthy();
  // The same two controls in the same place, and brand copy for a seller rather than a buyer.
  expect(await screen.findByRole("button", { name: "Switch to dark mode" })).toBeTruthy();
  expect(await screen.findByRole("button", { name: "العربية" })).toBeTruthy();
  expect(document.querySelector(".auth-brand-line")?.textContent).toContain("Your products");
  expect(document.querySelector(".auth-brand-points")?.textContent).not.toContain("clinics, from every seller");
});

it("AUTH-SHELL prints the sign-in screen in Arabic, with no English inside it", async () => {
  await i18n.changeLanguage("ar");
  history.replaceState(null, "", "/#/signin");
  render(<Storefront />);
  // The heading is Arabic, with no Latin letters in it: the screen is not half translated.
  const arabicHeading = await screen.findByRole("heading", { level: 1 });
  expect(arabicHeading.textContent).toMatch(/[\u0600-\u06FF]/);
  expect(arabicHeading.textContent).not.toMatch(/[A-Za-z]/);
  expect(await screen.findByLabelText("البريد الإلكتروني")).toBeTruthy();
  expect(await screen.findByLabelText("كلمة المرور")).toBeTruthy();
  expect(await screen.findByRole("button", { name: "تسجيل الدخول" })).toBeTruthy();
  expect(document.body.textContent).not.toContain("Debug");

  cleanup();
  render(<Admin />);
  expect((await screen.findByRole("heading", { level: 1 })).textContent).not.toMatch(/[A-Za-z]/);
  expect(
    await screen.findByRole("button", { name: "المتابعة باسم " + seededPeople.admin.ar }),
  ).toBeTruthy();
});
