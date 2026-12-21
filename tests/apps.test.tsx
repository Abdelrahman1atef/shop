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
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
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
it("shows only approved products and lets the customer save and add items", () => {
  mount(<Storefront />);
  click("Next slide");
  expect(screen.getByText(/Explore rotary files/)).toBeTruthy();
  click("Shop now");
  expect(screen.queryByText("NiTi Files 25 mm")).toBeNull();
  click(/Wishlist Rotary Files/);
  click("Wishlist");
  const link = screen.getByRole("link", { name: /EndoStar Rotary Files/ });
  expect(link.getAttribute("href")).toBe("/#/product/D106");
  fireEvent.click(link);
  expect(location.hash).toBe("#/product/D106");
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(
    within(screen.getByRole("region", { name: "Product details" })).getByRole(
      "button",
      { name: "Add to cart" },
    ),
  );
  expect(
    within(screen.getByRole("dialog")).getByText("Rotary Files • Set of 5"),
  ).toBeTruthy();
  expect(store.snapshot().cart).toHaveLength(3);
});
it("connects the supplier form, admin approval and storefront search", async () => {
  mount(<Supplier />);
  click("Add product");
  click("Submit for review");
  expect(await screen.findByRole("alert")).toBeTruthy();
  fill("Product name", "Clinic gloves");
  fill("Brand", "Care");
  fill("Price (EGP)", "150.50");
  await uploadPhoto();
  click("Submit for review");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByText("Submitted for review")).toBeTruthy();
  expect(store.snapshot().products[0].status).toBe("Pending");
  mount(<Admin />);
  click(/^Reviews/);
  const row = screen
    .getByText("Clinic gloves")
    .closest(".record") as HTMLElement;
  fireEvent.click(within(row).getByText("Approve"));
  mount(<Storefront />);
  fill("Search products", "clinic gloves");
  click("Search");
  expect(screen.getByText("Clinic gloves")).toBeTruthy();
  expect(store.snapshot().products[0].price).toBe(15050);
});

it("keeps unapproved supplier edits out of a saved cart", () => {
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
  click("Cart 3");
  expect(screen.queryByText("Pending new model")).toBeNull();
  expect(screen.getByText("Product unavailable")).toBeTruthy();
  expect(screen.getByText("Checkout").hasAttribute("disabled")).toBe(true);
  click("Remove");
  expect(screen.getByText("Checkout").hasAttribute("disabled")).toBe(false);
});
it("lets shoppers reduce a line after a stock decrease", () => {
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
  click("Cart 6");
  fireEvent.click(screen.getAllByLabelText("Decrease quantity")[0]);
  expect(store.snapshot().cart[0].quantity).toBe(2);
  expect(screen.getByText("Checkout").hasAttribute("disabled")).toBe(false);
});
it("applies admin switches to supplier screens", () => {
  mount(<Admin />);
  click("Settings");
  fireEvent.click(
    screen.getByRole("switch", { name: "Require admin approval" }),
  );
  mount(<Supplier />);
  expect(screen.getByText("New submissions publish immediately.")).toBeTruthy();
  mount(<Admin />);
  click("Settings");
  fireEvent.click(
    screen.getByRole("switch", { name: "Allow supplier submissions" }),
  );
  mount(<Supplier />);
  expect(
    screen
      .getByRole("button", { name: "Add product" })
      .hasAttribute("disabled"),
  ).toBe(true);
});
it("shares demo orders and shipping progress", () => {
  mount(<Storefront />);
  click("Cart 2");
  click("Checkout");
  fill("Recipient name", "Test buyer");
  fill("Phone number", "01000000000");
  fill("Street, building and apartment", "25 Sample Street");
  click("Place demo order");
  expect(screen.getByText(/Order placed #1049/)).toBeTruthy();
  mount(<Admin />);
  click("Orders");
  fireEvent.click(screen.getAllByText("Mark as shipped")[0]);
  mount(<Storefront />);
  click("Track order");
  const order = screen.getByText("Order #1049").closest("section")!;
  expect(within(order).getByText("Shipped")).toBeTruthy();
});
it("ORDERS offers a way back to every order when a search matches nothing", () => {
  history.replaceState({}, "", "/#/orders");
  mount(<Storefront />);
  fireEvent.change(screen.getByLabelText("Search orders"), {
    target: { value: "zzz" },
  });
  expect(screen.getByText("No matching orders.")).toBeTruthy();
  click("Show every order");
  expect(screen.queryByText("No matching orders.")).toBeNull();
  expect(screen.getByText("Order #1048")).toBeTruthy();
});
it("changes direction and renders localized products and dashboards", () => {
  mount(<Storefront />);
  click("العربية");
  expect(document.documentElement.dir).toBe("rtl");
  // A product this person bought appears twice: once in the buy-again row, once in best sellers.
  expect(
    screen.getAllByText("كومبوزيت فيلتك يونيفرسال A2").length,
  ).toBeGreaterThan(0);
  mount(<Admin />);
  click("الإعدادات");
  expect(
    screen.getByRole("switch", { name: "اشتراط موافقة المدير" }),
  ).toBeTruthy();
  mount(<Supplier />);
  expect(screen.getByText("لوحة المورّد")).toBeTruthy();
  click("English");
  expect(document.documentElement.dir).toBe("ltr");
});
