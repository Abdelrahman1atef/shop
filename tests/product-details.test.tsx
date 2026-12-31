import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { shopSchema } from "@shop/shared/domain/shop";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
import { defaults, optionsFor } from "@shop/shared/domain/options";
import { Storefront } from "../apps/customer-web/src/App";
import { productInfo } from "../apps/customer-web/src/features/product-details/data/model/responses/product_info";
import { signInAs } from "./session";

beforeEach(() => {
  signInAs("customer");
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
const fill = async (name: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(name), { target: { value } });

function openProduct(id: string) {
  history.replaceState(null, "", "/#/product/" + id);
  render(
      <Storefront />
  );
}
const click = async (name: string) =>
  fireEvent.click(await screen.findByRole("button", { name }));
const select = async (name: string) =>
  fireEvent.click(await screen.findByRole("radio", { name }));
it("shows a deep-linked product and navigates between photos without losing the selection", async () => {
  openProduct("D101");
  // The page takes focus once the screen it is on has mounted, which is after the chunk lands.
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("heading", {
        level: 1,
        name: "Filtek Universal Composite",
      }),
    ),
  );
  await select("A3");
  await click("Next photo");
  expect(
    screen
      .getByRole("button", { name: "Front view" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  await click("Enlarge photo");
  expect(await screen.findByRole("dialog")).toBeTruthy();
  await click("Close");
  expect(await screen.findByRole("radio", { name: "A3", checked: true })).toBeTruthy();
});
it("keeps two configurations separate through checkout and preserves old cart entries", async () => {
  openProduct("D101");
  await select("B1");
  await select("20 × 0.2 g capsules");
  // The page carries the product's own quantity control; the cards below it carry theirs, so the
  // click is scoped to the purchase section rather than the whole screen.
  const purchase = await screen.findByRole("region", { name: "Product details" });
  fireEvent.click(
    within(purchase).getByRole("button", { name: "Increase quantity" }),
  );
  fireEvent.click(
    within(purchase).getByRole("button", { name: "Add to cart" }),
  );
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByText(/Shade B1/)).toBeTruthy();
  expect(dialog.getByText(/Shade A2/)).toBeTruthy();
  expect(dialog.queryByText(/Composite A2/)).toBeNull();
  await click("Checkout");
  await fill("Recipient name", "Test buyer");
  await fill("Phone number", "01000000000");
  await fill("Street, building and apartment", "25 Sample Street");
  await click("Place demo order");
  const shop = shopSchema.parse(store.snapshot());
  const variants = shop.orders[0].items.filter((item) => item.id === "D101");
  expect(variants.map((item) => [item.options?.Shade, item.quantity])).toEqual([
    ["A2", 1],
    ["B1", 2],
  ]);
  expect(shop.products.find((p) => p.id === "D101")?.stock).toBe(29);
  expect(location.hash).toBe("#/orders/1049");
  const orderMain = await screen.findByRole("main");
  await waitFor(() => expect(within(orderMain).getByText(/Shade B1/)).toBeTruthy());
});
it("uses category-specific controls, restores search on back and hides pending listings", async () => {
  render(
      <Storefront />
  );
  fireEvent.change(await screen.findByRole("searchbox"), {
    target: { value: "nitrile" },
  });
  await click("Search");
  await click("Choose options");
  expect(location.hash).toBe("#/product/D103");
  await select("XL");
  expect(screen.queryByText("Shade")).toBeNull();
  history.back();
  await waitFor(async () =>
    expect((await screen.findByRole("searchbox")).getAttribute("value")).toBe("nitrile"),
  );
  await waitFor(async () =>
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toContain(
      "Search results",
    ),
  );
  cleanup();
  openProduct("D113");
  expect(await screen.findByText("Product unavailable")).toBeTruthy();
  expect(screen.queryByText(/NiTi Files/)).toBeNull();
});
it("localizes options and selections in Arabic", async () => {
  openProduct("D106");
  await click("العربية");
  await select("٣١ مم");
  await click("أضف للسلة");
  expect(
    within(await screen.findByRole("dialog")).getByText(/طول المبرد ٣١ مم/),
  ).toBeTruthy();
  await click("إغلاق");
  await click("English");
});
it("rejects invalid options and prevents overbooking inventory across configurations", async () => {
  const current = seed();
  const product = current.products.find((p) => p.id === "D101")!;
  const change = {
    type: "quantity",
    id: product.id,
    value: 32,
    options: { ...defaults(product), Shade: "D3" },
  } as const;
  expect(() => apply(current, change)).toThrow(ShopError);
  expect(() =>
    apply(current, { ...change, value: 1, options: { Shade: "ZZ" } }),
  ).toThrow(ShopError);
  const next = apply(current, { ...change, value: 31 });
  expect(next.cart.length).toBe(3);
  const remove = apply(next, { ...change, value: 0 });
  expect(remove.cart).toEqual(current.cart);
  const legacy = apply(next, { type: "quantity", value: 0, id: "D101" });
  expect(legacy.cart.find((i) => i.id === "D101")?.options?.Shade).toBe("D3");
});
it("offers specifications for all live samples and avoids unrelated claims on new listings", async () => {
  const products = seed().products.filter((p) => p.status === "Published");
  for (const p of products) {
    expect(productInfo(p, defaults(p)).summary).toBeTruthy();
    if (p.id !== "D105") expect(optionsFor(p).length).toBeGreaterThan(0);
  }
  const custom = {
    ...products.find((p) => p.id === "D103")!,
    name: "Latex gloves",
  };
  expect(defaults(custom)).toEqual({ "Glove size": "M" });
  expect(productInfo(custom, defaults(custom)).summary).toBe("");
});
