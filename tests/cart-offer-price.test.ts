// @vitest-environment node
import { expect, it } from "vitest";
import { demoShop } from "@shop/shared/data/demo/generate";
import { apply } from "@shop/shared/data/shop_commands";
import { cartOffersResolve, resolveCartLines } from "@shop/shared/domain/cart";
import { defaults } from "@shop/shared/domain/options";
import type { Shop } from "@shop/shared/domain/shop";

/**
 * A cart line is priced by the offer it names.
 *
 * A product the API serves carries one offer per seller, at each seller's own price. The cart
 * resolved a line at the product's own price - the cheapest offer's - so a line that named a
 * dearer offer was shown and totalled at a price no server would honour, and the order came back
 * as "the total changed" for a cart the buyer had just been shown. The two agree only on a
 * product with a single offer, which is why the demo store never showed it.
 */

const shop = (): Shop => {
  const base = demoShop({ products: 8 });
  const product = base.products.find(
    (row) => row.status === "Published" && row.stock > 0 && (row.offers ?? []).length > 0,
  );
  if (!product) throw new Error("the demo has no published product to price");
  const dearer = {
    ...(product.offers ?? [])[0],
    id: "offer-dear",
    supplier: "sup-dear",
    price: product.price + 4000,
    stock: 7,
    version: 1,
  };
  return {
    ...base,
    products: [
      { ...product, price: product.price, offers: [{ ...(product.offers ?? [])[0], price: product.price }, dearer] },
      ...base.products.slice(1),
    ],
    suppliers: [
      ...(base.suppliers ?? []),
      {
        id: "sup-dear",
        name: "Dear Seller",
        ar: "بائع أعلى سعرًا",
        initials: "DS",
        prepDays: 2,
        rating: 4,
        area: "Cairo",
        policy: "Unopened items.",
        returnWindowDays: 14,
        returnPolicy: "Unopened items.",
        returnPolicyAr: "المنتجات غير المفتوحة.",
        status: "active" as const,
      },
    ],
    cart: [],
  };
};

it("prices a cart line at the offer it names", () => {
  const state = shop();
  const product = state.products[0];
  const named = (product.offers ?? []).find((offer) => offer.id === "offer-dear");
  if (!named) throw new Error("no dear offer in the fixture");
  const withLine: Shop = {
    ...state,
    cart: [{ id: product.id, offerId: named.id, quantity: 1, options: defaults(product) }],
  };
  const [line] = resolveCartLines(withLine);
  expect(line.offerId).toBe("offer-dear");
  expect(line.price).toBe(named.price);
  expect(line.price).not.toBe(product.price);
});

it("puts the offer the page selected in the cart, not another of the product's offers", () => {
  const state = shop();
  const product = state.products[0];
  const selected = (product.offers ?? []).find((offer) => offer.id === "offer-dear");
  if (!selected) throw new Error("no dear offer in the fixture");
  const next = apply(state, {
    type: "quantity",
    id: product.id,
    offerId: selected.id,
    value: 1,
    options: defaults(product),
  });
  expect(next.cart).toHaveLength(1);
  expect(next.cart[0].id).toBe(product.id);
  expect(next.cart[0].offerId).toBe(selected.id);
  expect(resolveCartLines(next)[0].price).toBe(selected.price);
});

it("refuses an add whose offer id is not on the product it names", () => {
  const state = shop();
  const product = state.products[0];
  expect(() =>
    apply(state, {
      type: "quantity",
      id: product.id,
      offerId: "offer-from-another-product",
      value: 1,
      options: defaults(product),
    }),
  ).toThrow(/This item changed/);
});

it("accepts the second seller's offer once the product page has folded the product in", () => {
  // The grid's card gives the store one offer - the cheapest seller's. The page reads the whole
  // product and folds it in; without that fold the add below is refused, which is a buy button
  // that does nothing for a listing the page is displaying.
  const state = shop();
  const product = state.products[0];
  const second = (product.offers ?? []).find((offer) => offer.id === "offer-dear");
  if (!second) throw new Error("no second offer in the fixture");

  const fromList: Shop = { ...state, products: [{ ...product, offers: [(product.offers ?? [])[0]] }] };
  expect(() =>
    apply(fromList, {
      type: "quantity",
      id: product.id,
      offerId: second.id,
      value: 1,
      options: defaults(product),
    }),
  ).toThrow(/This item changed/);

  const folded = apply(fromList, { type: "product", product });
  const next = apply(folded, {
    type: "quantity",
    id: product.id,
    offerId: second.id,
    value: 1,
    options: defaults(product),
  });
  expect(next.cart).toHaveLength(1);
  expect(next.cart[0].offerId).toBe(second.id);
  expect(resolveCartLines(next)[0].price).toBe(second.price);
});

it("says a cart cannot be priced when a line names an offer its product does not carry", () => {
  const state = shop();
  const product = state.products[0];
  expect(cartOffersResolve(state)).toBe(true);
  const stray: Shop = {
    ...state,
    cart: [{ id: product.id, offerId: "offer-from-another-product", quantity: 1, options: {} }],
  };
  expect(cartOffersResolve(stray)).toBe(false);
});
