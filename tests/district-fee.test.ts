// @vitest-environment node
import { expect, it } from "vitest";
import { cartDeliveryFee } from "@shop/shared/domain/shipments";
import type { Shop } from "@shop/shared/domain/shop";

/**
 * The district's delivery fee is charged once, on its own, and the screen adds up.
 *
 * The checkout used to print the chosen district's rate and charge only the sellers' fees, so
 * the number on the row was in neither the delivery line nor the total. The owner decided the
 * district's fee is charged and shown clearly at payment, which makes it the order's own amount:
 * one per order, for the address the buyer picked, never once per shipment.
 */

const MAADI = 3500; // ٣٥ ج.م. the district the buyer chose
const A = 4500; // seller A's own delivery fee
const B = 5000; // seller B's own delivery fee

const shop = {
  suppliers: [
    { id: "sup-a", name: "A", ar: "أ", initials: "A", prepDays: 1, rating: 4, area: "Cairo", policy: "x", fee: A },
    { id: "sup-b", name: "B", ar: "ب", initials: "B", prepDays: 1, rating: 4, area: "Giza", policy: "x", fee: B },
    { id: "sup-c", name: "C", ar: "ج", initials: "C", prepDays: 1, rating: 4, area: "Giza", policy: "x" },
  ],
  products: [
    { id: "p-a", offers: [{ id: "o-a", supplier: "sup-a" }] },
    { id: "p-b", offers: [{ id: "o-b", supplier: "sup-b" }] },
    { id: "p-c", offers: [{ id: "o-c", supplier: "sup-c" }] },
  ],
  cart: [
    { id: "p-a", offerId: "o-a", quantity: 1 },
    { id: "p-b", offerId: "o-b", quantity: 1 },
  ],
} as unknown as Shop;

const quote = (cart: Shop["cart"]) =>
  cartDeliveryFee(cart, shop.products, shop.suppliers ?? [], MAADI, []);

it("charges the two sellers' fees and the district's fee, and they add up", () => {
  const result = quote(shop.cart);
  expect(result.shipments).toHaveLength(2);
  expect(result.shipments.reduce((sum, row) => sum + row.fee, 0)).toBe(A + B);
  expect(result.districtFee).toBe(MAADI);
  // ٤٬٧٩٥ products + ٩٥ sellers' delivery + ٣٥ المعادي = ٤٬٩٢٥
  expect(479500 + result.fee).toBe(492500);
});

it("charges the district's fee once, whatever the number of shipments", () => {
  const one = quote([{ id: "p-a", offerId: "o-a", quantity: 1 }]);
  const two = quote(shop.cart);
  const three = quote([...shop.cart, { id: "p-c", offerId: "o-c", quantity: 1 }]);
  expect([one, two, three].map((row) => row.districtFee)).toEqual([MAADI, MAADI, MAADI]);
  // Not per shipment: the delivery charge minus the sellers' fees is the district's fee alone.
  for (const row of [one, two, three]) {
    const sellers = row.shipments.reduce((sum, shipment) => sum + shipment.fee, 0);
    expect(row.fee - sellers).toBe(MAADI);
  }
  // A seller that sets no fee charges none, rather than charging the district's fee again.
  expect(three.shipments.find((row) => row.supplier === "sup-c")?.fee).toBe(0);
});
