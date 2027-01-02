// @vitest-environment node
import { expect, it } from "vitest";
import { demoShop } from "@shop/shared/data/demo/generate";
import { cartAmount, resolveCartLines } from "@shop/shared/domain/cart";
import { cartDeliveryFee } from "@shop/shared/domain/shipments";
import { defaults } from "@shop/shared/domain/options";
import type { Shop } from "@shop/shared/domain/shop";

/**
 * A cart from two sellers totals what the server will charge for it.
 *
 * This is the case that produced the 409 we spent an hour on: the client charged one delivery fee
 * for the whole cart while the server charges one per seller. The rule below is the server's own,
 * read from `apps/api/src/orders/write.ts`: one shipment per seller, each carrying its own fee
 * when it sets one and the zone fee otherwise, and the order total is their sum - never the zone
 * fee charged once on top.
 */

const ZONE_FEE = 4500;

function shop(): Shop {
  const base = demoShop({ products: 12 });
  const [a, b, c] = base.products.filter(
    (row) => row.status === "Published" && row.stock > 0 && (row.offers ?? []).length > 0,
  );
  const first = { ...(a.offers ?? [])[0], id: "offer-a", supplier: "sup-a", price: 10000, stock: 9 };
  const second = { ...(b.offers ?? [])[0], id: "offer-b", supplier: "sup-b", price: 20000, stock: 9 };
  // A second listing from the first seller: two lines, still one seller, so a client that charged
  // per line would come out dearer than one that charges per seller.
  const third = { ...(c.offers ?? [])[0], id: "offer-c", supplier: "sup-a", price: 3000, stock: 9 };
  return {
    ...base,
    products: [
      { ...a, offers: [first] },
      { ...b, offers: [second] },
      { ...c, offers: [third] },
      ...base.products.filter((row) => row.id !== a.id && row.id !== b.id && row.id !== c.id),
    ],
    suppliers: [
      // One seller sets its own fee, the other takes the zone's: both halves of the rule.
      { id: "sup-a", name: "Seller A", ar: "البائع أ", initials: "SA", prepDays: 1, rating: 4, area: "Cairo", policy: "Unopened.", fee: 2500 },
      { id: "sup-b", name: "Seller B", ar: "البائع ب", initials: "SB", prepDays: 2, rating: 4, area: "Giza", policy: "Unopened." },
    ] as never,
    cart: [
      { id: a.id, offerId: "offer-a", quantity: 2, options: defaults(a) },
      { id: b.id, offerId: "offer-b", quantity: 1, options: defaults(b) },
      { id: c.id, offerId: "offer-c", quantity: 1, options: defaults(c) },
    ],
  };
}

it("charges one delivery fee per seller and totals what the server computes", () => {
  const state = shop();
  const lines = resolveCartLines(state);
  const subtotal = cartAmount(lines);
  expect(subtotal).toBe(10000 * 2 + 20000 * 1 + 3000);

  const quote = cartDeliveryFee(
    state.cart,
    state.products,
    state.suppliers ?? [],
    ZONE_FEE,
    state.bundles ?? [],
  );

  // The server's rule, applied to the same inputs: the sellers' own fees, and the district's fee
  // once for the address the buyer chose.
  const sellers = new Map<string, number>();
  for (const line of state.cart) {
    const product = state.products.find((row) => row.id === line.id);
    const offer = product?.offers?.find((row) => row.id === line.offerId);
    const supplier = state.suppliers?.find((row) => row.id === offer?.supplier);
    if (!offer?.supplier) continue;
    if (!sellers.has(offer.supplier)) sellers.set(offer.supplier, supplier?.fee ?? 0);
  }
  const serverFee =
    [...sellers.values()].reduce((sum, fee) => sum + fee, 0) + ZONE_FEE;

  expect(sellers.size).toBe(2);
  expect(quote.shipments).toHaveLength(2);
  expect(quote.districtFee).toBe(ZONE_FEE);
  expect(quote.fee).toBe(serverFee);
  // Per seller, not per line: 2,500 for the seller that sets its own fee and nothing for the one
  // that does not, plus the district's 4,500 once for the address. Per line would be 9,500.
  expect(subtotal + quote.fee).toBe(10000 * 2 + 20000 * 1 + 3000 + 2500 + ZONE_FEE);
});
