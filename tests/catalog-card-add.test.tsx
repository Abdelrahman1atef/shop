import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { shopSchema, type Product, type Shop } from "@shop/shared/domain/shop";
import { defaultSuppliers } from "@shop/shared/domain/suppliers";
import { Storefront } from "../apps/customer-web/src/App";

/**
 * CARD-ADD: the catalogue card adds the line it can name.
 *
 * A card that carries no choice to make (no option group, no pack) gets a quantity control and an
 * add button, and the add goes through the same `quantity` command the product page uses, naming
 * the offer the card is showing. A card that still has a choice to make keeps the product page,
 * because adding a size or a pack the buyer never picked is worse than making them open it.
 */

const supplier = "kelancare-supply";
const other = "delta-dental";

function offer(id: string, price: number, stock: number, seller = supplier) {
  return {
    id: `${id}@${seller}`,
    productId: id,
    supplier: seller,
    price,
    stock,
    sku: "SK-" + id,
    status: "Published" as const,
    version: 1,
  };
}

const base = seed();
const sample = base.products.find((row) => row.status === "Published")!;

/** A listing with nothing to choose: one seller, no options, no pack. */
const plain: Product = shopSchema.shape.products.element.parse({
  ...sample,
  id: "CARD-ADD",
  name: "CARD-ADD gloves",
  ar: "قفازات",
  brand: "Cardbrand",
  category: "Disposables",
  optionGroups: [],
  pack: undefined,
  price: 12000,
  stock: 6,
  offers: [offer("CARD-ADD", 12000, 6, supplier), offer("CARD-ADD", 13500, 4, other)],
});

/** A listing that still asks for a size, so the card must not add it. */
const withOptions: Product = shopSchema.shape.products.element.parse({
  ...sample,
  id: "CARD-OPTIONS",
  name: "CARD-OPTIONS gloves",
  ar: "قفازات بخيارات",
  brand: "Cardbrand",
  category: "Disposables",
  optionGroups: [{ name: "Glove size", values: ["S", "M", "L"], initial: "M" }],
  pack: undefined,
  price: 9000,
  stock: 8,
  offers: [offer("CARD-OPTIONS", 9000, 8, supplier)],
});

/** A listing sold in packs, which the card shows at the pack price and opens on the page. */
const packed: Product = shopSchema.shape.products.element.parse({
  ...sample,
  id: "CARD-PACK",
  name: "CARD-PACK gloves",
  ar: "قفازات بالعبوة",
  brand: "Cardbrand",
  category: "Disposables",
  optionGroups: [],
  pack: { size: 10, price: 110000 },
  price: 12000,
  stock: 40,
  offers: [offer("CARD-PACK", 12000, 40, supplier)],
});

function shopWith(products: Product[], sellers = defaultSuppliers()): Shop {
  return shopSchema.parse({
    ...base,
    suppliers: sellers,
    products: [...base.products, ...products],
  });
}

function install(shop: Shop) {
  localStorage.setItem("dentora.demo.v1", JSON.stringify(shop));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
}

function mount(hash: string) {
  cleanup();
  history.replaceState(null, "", "/" + hash);
  render(<Storefront />);
}

/** The card a listing is drawn in, found by the name it prints. */
async function card(name: string): Promise<HTMLElement> {
  const node = await screen.findByText(name);
  const article = node.closest("article");
  if (!article) throw new Error(`no card for ${name}`);
  return article as HTMLElement;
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
afterEach(cleanup);

it("adds the listing from the card, with the quantity the stepper asked for, against the offer the card shows", async () => {
  install(shopWith([plain, withOptions, packed]));
  mount("#/Shop all");
  const box = await card("CARD-ADD gloves");
  fireEvent.click(within(box).getByRole("button", { name: "Increase quantity" }));
  fireEvent.click(within(box).getByRole("button", { name: "Increase quantity" }));
  expect(within(box).getByLabelText("Quantity").textContent).toBe("3");
  fireEvent.click(within(box).getByRole("button", { name: /Add to cart/ }));
  const line = store.snapshot().cart.find((row) => row.id === "CARD-ADD");
  expect(line?.quantity).toBe(3);
  // The cheapest published offer in stock is the one the product page would have led with.
  expect(line?.offerId).toBe("CARD-ADD@kelancare-supply");
});

it("stops the stepper at the shelf the store would accept", async () => {
  install(shopWith([plain, withOptions, packed]));
  mount("#/Shop all");
  const box = await card("CARD-ADD gloves");
  const increase = within(box).getByRole("button", {
    name: "Increase quantity",
  }) as HTMLButtonElement;
  for (let press = 0; press < 10; press += 1) fireEvent.click(increase);
  // The listing holds six, so the card offers six and no more.
  expect(within(box).getByLabelText("Quantity").textContent).toBe("6");
  expect(increase.disabled).toBe(true);
});

it("counts what is already in the cart against the same shelf", async () => {
  install(shopWith([plain, withOptions, packed]));
  store.send({ type: "quantity", id: "CARD-ADD", value: 4 }, store.snapshot());
  mount("#/Shop all");
  const box = await card("CARD-ADD gloves");
  const increase = within(box).getByRole("button", {
    name: "Increase quantity",
  }) as HTMLButtonElement;
  fireEvent.click(increase);
  expect(within(box).getByLabelText("Quantity").textContent).toBe("2");
  expect(increase.disabled).toBe(true);
});

it("keeps the product page for a listing that still asks the buyer to choose", async () => {
  install(shopWith([plain, withOptions, packed]));
  mount("#/Shop all");
  const options = await card("CARD-OPTIONS gloves");
  expect(
    within(options).getByRole("button", { name: "Choose options" }),
  ).toBeTruthy();
  expect(within(options).queryByRole("button", { name: "Increase quantity" })).toBeNull();
  const packs = await card("CARD-PACK gloves");
  // A pack is priced per pack, and the card keeps the page so the buyer picks the format there.
  expect(within(packs).getByRole("button", { name: "Choose options" })).toBeTruthy();
  expect(within(packs).queryByRole("button", { name: "Increase quantity" })).toBeNull();
  // Nothing was added by drawing the cards.
  expect(store.snapshot().cart.some((row) => row.id.startsWith("CARD-"))).toBe(false);
});

it("prints what the lead seller promises on the card", async () => {
  const fast = defaultSuppliers().map((seller) =>
    seller.id === supplier ? { ...seller, prepDays: 1 } : seller,
  );
  install(shopWith([plain, withOptions, packed], fast));
  mount("#/Shop all");
  const box = await card("CARD-ADD gloves");
  expect(within(box).getByText("Ships in 1 day")).toBeTruthy();
});

it("names the same offer the product page names for the same listing", async () => {
  install(shopWith([plain, withOptions, packed]));
  mount("#/Shop all");
  const box = await card("CARD-ADD gloves");
  fireEvent.click(within(box).getByRole("button", { name: /Add to cart/ }));
  const fromCard = store
    .snapshot()
    .cart.find((row) => row.id === "CARD-ADD")?.offerId;
  // Empty the line, then let the listing's own page add it the way it always has.
  store.send(
    { type: "quantity", id: "CARD-ADD", offerId: fromCard, value: 0 },
    store.snapshot(),
  );
  mount("#/product/CARD-ADD");
  const purchase = await screen.findByRole("region", { name: "Product details" });
  fireEvent.click(within(purchase).getByRole("button", { name: /Add to cart/ }));
  const fromPage = store
    .snapshot()
    .cart.find((row) => row.id === "CARD-ADD")?.offerId;
  // The cheaper of the two sellers, which is the row the page leads with.
  expect(fromCard).toBe("CARD-ADD@kelancare-supply");
  expect(fromPage).toBe(fromCard);
});
