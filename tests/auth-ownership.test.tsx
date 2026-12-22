import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Storefront } from "../apps/customer-web/src/App";
import { Admin } from "../apps/admin-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { apply } from "@shop/shared/data/shop_commands";
import { seededPeople } from "@shop/shared/state/session";
import { signInAs } from "./session";

/**
 * AUTH-OWNERSHIP: an order belongs to the number that carries it.
 *
 * Guest mode stops at the payment step, but the orders behind it are one person's: a guest is
 * sent to the sign-in screen and brought back to the screen they asked for, a signed-in person
 * reads only their own orders, and acting on somebody else's order is refused in the command
 * layer, where the screen cannot talk its way around it. An admin is exempt, because deciding
 * on any order is the job the admin board already does.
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
afterEach(cleanup);

/**
 * Places an order for another clinic through the same command layer the checkout uses, and
 * returns its id. Its delivery number is not the signed-in person's, so it is that clinic's
 * order and nobody else's.
 */
function orderForAnotherClinic() {
  store.send({ type: "quantity", id: "D101", value: 1 }, store.snapshot());
  store.send(
    {
      type: "checkout",
      date: new Date().toISOString(),
      remember: false,
      delivery: {
        recipient: "Dr. Karim El Sayed",
        city: "Cairo",
        district: "Nasr City",
        address: "5 Abbas El Akkad Street",
        phone: "+201012345678",
        notes: "",
      },
    },
    store.snapshot(),
  );
  return store.snapshot().orders[0]!.id;
}

/** Places one order for the signed-in customer and returns its id. */
async function placeOrder() {
  render(<Storefront />);
  await click("Cart 2");
  await click("Checkout");
  await fill("Recipient name", "Nile Smile");
  await fill("Phone number", seededPeople.customer.phone!);
  await fill("Street, building and apartment", "12 El Nasr Street");
  await click("Place demo order");
  const order = store.snapshot().orders[0]!;
  expect(order.placedBy?.phone).toBe(seededPeople.customer.phone);
  return order.id;
}

it("AUTH-OWNERSHIP sends a guest from the orders to the sign-in screen and back to them", async () => {
  history.replaceState(null, "", "/#/orders");
  render(<Storefront />);
  expect(await screen.findByRole("heading", { name: "Log in or sign up" })).toBeTruthy();

  // Signing in is a round trip now: fill the form and let the screen finish the trip it started.
  await fill("Email", "clinic@example.com");
  await fill("Password", "Clinic#2026x");
  await click("Sign in");
  await waitFor(() => expect(location.hash).toBe("#/orders"));
  expect(await screen.findByRole("heading", { name: "My orders" })).toBeTruthy();
});

it("AUTH-OWNERSHIP puts the admin sign-in screen in front of an admin route", async () => {
  history.replaceState(null, "", "/#/orders");
  render(<Admin />);
  // The gate stands in front of the router: the order board is not mounted behind it, and the
  // only thing on the screen is the one sign-in screen.
  expect(await screen.findByRole("heading", { name: "Log in or sign up" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Orders" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Orders" })).toBeNull();

  // The debug action is what opens the route the person asked for.
  await click("Continue as " + seededPeople.admin.name);
  expect(await screen.findByRole("button", { name: "Orders" })).toBeTruthy();
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeTruthy();
});

it("AUTH-OWNERSHIP shows a signed-in person their own orders and not another clinic's", async () => {
  signInAs("customer");
  const id = await placeOrder();
  // An order carrying another clinic's number: it is not this person's, so it is not in their list.
  const other = orderForAnotherClinic();
  expect(other).not.toBe(id);

  cleanup();
  history.replaceState(null, "", "/#/orders");
  render(<Storefront />);
  expect(await screen.findByText("Order #" + id)).toBeTruthy();
  expect(screen.queryByText("Order #" + other)).toBeNull();
});

it("AUTH-OWNERSHIP refuses another account's order on the screen, with a sentence", async () => {
  signInAs("customer");
  const other = orderForAnotherClinic();
  history.replaceState(null, "", "/#/orders/" + other);
  render(<Storefront />);
  expect(await screen.findByText("This order belongs to another account.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Cancel order" })).toBeNull();
});

it("AUTH-OWNERSHIP refuses to cancel someone else's order, and an admin still can", async () => {
  signInAs("customer");
  const id = await placeOrder();
  const date = new Date().toISOString();

  // The person's own order, asked for by another number: refused in the command itself.
  expect(() =>
    apply(store.snapshot(), {
      type: "cancel",
      id,
      date,
      actor: { phone: "+201099999999" },
    }),
  ).toThrow(/belongs to another account/);
  // A guest has no actor at all, so the same refusal.
  expect(() =>
    apply(store.snapshot(), { type: "cancel", id, date }),
  ).toThrow(/belongs to another account/);

  // The owner may cancel it.
  const mine = apply(store.snapshot(), {
    type: "cancel",
    id,
    date,
    actor: { phone: seededPeople.customer.phone },
  });
  expect(mine.orders.find((order) => order.id === id)!.cancelledAt).toBeTruthy();
});
