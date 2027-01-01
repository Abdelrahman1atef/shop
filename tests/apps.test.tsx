import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { Admin } from "../apps/admin-web/src/App";
import { Supplier } from "../apps/supplier-web/src/App";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import type { ReactNode } from "react";
import { uploadPhoto } from "./photo";
import { signInFor } from "./session";

function mount(app: ReactNode) {
  cleanup();
  signInFor(app);
  render(app);
}
const click = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }));
/** Removing a cart line asks first and names the product, so the press lands on the confirm. */
const removeLine = async (name: string) => {
  fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
  const confirm = await screen.findByRole("group", { name: "Remove this line?" });
  expect(within(confirm).getByText(`Remove ${name}?`)).toBeTruthy();
  fireEvent.click(within(confirm).getByRole("button", { name: "Remove" }));
};
const fill = async (name: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(name), { target: { value } });
beforeEach(() => {
  history.replaceState({}, "", "/");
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
it("shows only approved products and lets the customer save and add items", async () => {
  mount(<Storefront />);
  await click("Next slide");
  expect(await screen.findByText(/Explore rotary files/)).toBeTruthy();
  await click("Shop now");
  expect(screen.queryByText("NiTi Files 25 mm")).toBeNull();
  await click(/Wishlist Rotary Files/);
  await click("Wishlist");
  const link = await screen.findByRole("link", { name: /EndoStar Rotary Files/ });
  expect(link.getAttribute("href")).toBe("/#/product/D106");
  fireEvent.click(link);
  expect(location.hash).toBe("#/product/D106");
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(
    within(await screen.findByRole("region", { name: "Product details" })).getByRole(
      "button",
      { name: "Add to cart" },
    ),
  );
  expect(
    within(await screen.findByRole("dialog")).getByText("Rotary Files • Set of 5"),
  ).toBeTruthy();
  expect(store.snapshot().cart).toHaveLength(3);
});
it("connects the supplier form, admin approval and storefront search", async () => {
  mount(<Supplier />);
  await click("Add product");
  await click("Submit for review");
  expect(await screen.findByRole("alert")).toBeTruthy();
  await fill("Product name", "Clinic gloves");
  await fill("Brand", "Care");
  await fill("Price (EGP)", "150.50");
  await uploadPhoto();
  await click("Submit for review");
  await waitFor(async () => expect(screen.queryByRole("dialog")).toBeNull());
  expect(await screen.findByText("Submitted for review")).toBeTruthy();
  expect(store.snapshot().products[0].status).toBe("Pending");
  mount(<Admin />);
  await click(/^Reviews/);
  const row = screen
    .getByText("Clinic gloves")
    .closest(".record") as HTMLElement;
  fireEvent.click(await within(row).findByText("Approve"));
  mount(<Storefront />);
  await fill("Search products", "clinic gloves");
  await click("Search");
  expect(await screen.findByText("Clinic gloves")).toBeTruthy();
  expect(store.snapshot().products[0].price).toBe(15050);
});

it("keeps unapproved supplier edits out of a saved cart", async () => {
  const product = store.snapshot().products.find((p) => p.id === "D102")!;
  store.send({ type: "quantity", id: product.id, value: 1 }, store.snapshot());
  store.send(
    {
      type: "save",
      role: "supplier",
      existing: product,
      data: { ...product, name: "Pending new model" },
    },
    store.snapshot(),
  );
  mount(<Storefront />);
  await click("Cart 3");
  expect(screen.queryByText("Pending new model")).toBeNull();
  expect(await screen.findByText("Product unavailable")).toBeTruthy();
  expect((await screen.findByText("Checkout")).hasAttribute("disabled")).toBe(true);
  await removeLine("Pending new model");
  expect((await screen.findByText("Checkout")).hasAttribute("disabled")).toBe(false);
});
it("lets shoppers reduce a line after a stock decrease", async () => {
  const product = store.snapshot().products.find((p) => p.id === "D101")!;
  store.send({ type: "quantity", id: product.id, value: 5 }, store.snapshot());
  store.send(
    {
      type: "save",
      role: "admin",
      existing: product,
      data: { ...product, stock: 2 },
    },
    store.snapshot(),
  );
  mount(<Storefront />);
  await click("Cart 6");
  fireEvent.click(screen.getAllByLabelText("Decrease quantity")[0]);
  expect(store.snapshot().cart[0].quantity).toBe(2);
  expect((await screen.findByText("Checkout")).hasAttribute("disabled")).toBe(false);
});
it("applies admin switches to supplier screens", async () => {
  mount(<Admin />);
  await click("Settings");
  fireEvent.click(
    await screen.findByRole("switch", { name: "Require admin approval" }),
  );
  mount(<Supplier />);
  expect(await screen.findByText("New submissions publish immediately.")).toBeTruthy();
  mount(<Admin />);
  await click("Settings");
  fireEvent.click(
    await screen.findByRole("switch", { name: "Allow supplier submissions" }),
  );
  mount(<Supplier />);
  expect(
    screen
      .getByRole("button", { name: "Add product" })
      .hasAttribute("disabled"),
  ).toBe(true);
});
it("shares demo orders and shipping progress", async () => {
  mount(<Storefront />);
  await click("Cart 2");
  await click("Checkout");
  await fill("Recipient name", "Test buyer");
  await fill("Phone number", "01000000000");
  await fill("Street, building and apartment", "25 Sample Street");
  await click("Place demo order");
  expect(await screen.findByText(/Order placed #1049/)).toBeTruthy();
  mount(<Admin />);
  await click("Orders");
  // The order board is its own chunk, so its actions arrive with it.
  fireEvent.click((await screen.findAllByText("Mark as shipped"))[0]);
  mount(<Storefront />);
  await click("Track order");
  const order = (await screen.findByText("Order #1049")).closest("section")!;
  expect(await within(order).findByText("Shipped")).toBeTruthy();
});
it("ORDERS offers a way back to every order when a search matches nothing", async () => {
  history.replaceState({}, "", "/#/orders");
  mount(<Storefront />);
  fireEvent.change(await screen.findByLabelText("Search orders"), {
    target: { value: "zzz" },
  });
  expect(await screen.findByText("No matching orders.")).toBeTruthy();
  await click("Show every order");
  expect(screen.queryByText("No matching orders.")).toBeNull();
  expect(await screen.findByText("Order #1048")).toBeTruthy();
});
it("changes direction and renders localized products and dashboards", async () => {
  mount(<Storefront />);
  await click("العربية");
  expect(document.documentElement.dir).toBe("rtl");
  // A product this person bought appears twice: once in the buy-again row, once in best sellers.
  expect(
    screen.getAllByText("كومبوزيت فيلتك يونيفرسال A2").length,
  ).toBeGreaterThan(0);
  mount(<Admin />);
  await click("الإعدادات");
  expect(
    await screen.findByRole("switch", { name: "اشتراط موافقة المدير" }),
  ).toBeTruthy();
  mount(<Supplier />);
  expect(await screen.findByText("لوحة المورّد")).toBeTruthy();
  await click("English");
  expect(document.documentElement.dir).toBe("ltr");
});
