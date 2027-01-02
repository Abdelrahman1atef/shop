// @vitest-environment node
import { expect, it } from "vitest";
import { orderFromApi } from "@shop/shared/features/orders/data/data_source/remote/order_mapping";
import { suppliersFromOrder } from "@shop/shared/features/orders/state/order_suppliers";
import { apply } from "@shop/shared/data/shop_commands";
import { demoShop } from "@shop/shared/data/demo/generate";
import { reorderLine } from "@shop/shared/domain/reorder";
import type { Shop } from "@shop/shared/domain/shop";

/**
 * The order page on a browser that has never opened a product page.
 *
 * The store's product comes from the grid's card, which carries one offer; the order carries the
 * seller's own terms on each shipment. The page read the store's book, which a fresh browser does
 * not have, and described the seller with defaults - one day of preparation and no return window
 * for a seller that ships in two and allows ten - and called a line the store could not resolve
 * "no longer sold". Visiting a product page first made both right by accident.
 */

const seller = {
  id: "nile-supply",
  name: "Nile Supply",
  ar: "نايل سبلاي",
  initials: "NS",
  fee: 5000,
  prepDays: 2,
  rating: 4.2,
  area: "Cairo",
  returnWindowDays: 10,
  returnPolicy: "Ten days, unopened.",
  returnPolicyAr: "عشرة أيام، غير مفتوح.",
  status: "ACTIVE" as const,
};

const payload = {
  id: "cmydorder1",
  number: "KC-20270102-F41856",
  stage: "PROCESSING" as const,
  placedBy: { id: "cust-1", name: "Man Atef", phone: "+201557667950" },
  address: { recipient: "Man Atef", phone: "+201557667950", country: "Egypt", city: "Cairo", district: "المعادي", address: "12 Nile Street", notes: "" },
  shipments: [
    {
      id: "shp-1",
      supplier: seller,
      stage: "PROCESSING" as const,
      deliveryFee: 5000,
      subtotal: 301500,
      lines: [
        {
          id: "line-1",
          offerId: "offer-nile",
          productId: "p-bien-air",
          name: "Bien-Air Turbine",
          ar: "قيبضة توربين",
          brand: "Bien-Air",
          image: null,
          packLabel: null,
          options: {},
          unitPrice: 301500,
          quantity: 1,
          lineTotal: 301500,
          taxBps: null,
          taxAmount: null,
          reviewed: false,
        },
      ],
      shippedAt: null,
      deliveredAt: null,
      receivedAt: null,
      version: 1,
    },
  ],
  cases: [],
  paymentMethod: "COD" as const,
  paymentState: "NONE" as const,
  subtotal: 301500,
  discountTotal: 0,
  taxTotal: 0,
  deliveryFee: 5000,
  grandTotal: 306500,
  currency: "EGP" as const,
  selfCancelUntil: null,
  cancelledAt: null,
  createdAt: "2027-01-02T09:00:00.000Z",
  version: 1,
};

const freshStore = (): Shop => {
  const base = demoShop({ products: 8 });
  const product = base.products.find(
    (row) => row.status === "Published" && row.stock > 0 && (row.offers ?? []).length > 0,
  );
  if (!product) throw new Error("no published product");
  return {
    ...base,
    // What the grid's card gives the store: one offer, the cheapest seller's.
    products: [
      { ...product, id: "p-bien-air", offers: [{ ...(product.offers ?? [])[0], id: "offer-lead", supplier: "kelancare-supply" }] },
      ...base.products.filter((row) => row.id !== product.id),
    ],
    suppliers: [],
    cart: [],
  };
};

it("folds the order's own sellers into a store that has no book", () => {
  const rows = suppliersFromOrder(orderFromApi(payload as never));
  expect(rows).toHaveLength(1);
  expect(rows[0].id).toBe("nile-supply");
  expect(rows[0].ar).toBe("نايل سبلاي");
  expect(rows[0].prepDays).toBe(2);
  expect(rows[0].returnWindowDays).toBe(10);
  expect(rows[0].fee).toBe(5000);

  // Folded in, the page's seller lookup resolves instead of falling back to defaults.
  const withBook = apply(freshStore(), { type: "suppliers", rows });
  const known = (withBook.suppliers ?? []).find((row) => row.id === "nile-supply");
  expect(known?.prepDays).toBe(2);
  expect(known?.returnWindowDays).toBe(10);
});

it("offers to buy a line again when the store's product does not carry the offer it bought", () => {
  const state = freshStore();
  const line = {
    id: "p-bien-air",
    offerId: "offer-nile",
    name: "Bien-Air Turbine",
    ar: "قيبضة توربين",
    image: 0 as const,
    price: 301500,
    quantity: 1,
    options: {},
  };
  const withoutOrder = reorderLine(state, line as never, "2027-01-02T09:00:00.000Z");
  expect(withoutOrder.state).toBe("gone");

  const withOrder = reorderLine(state, line as never, "2027-01-02T09:00:00.000Z", {
    supplier: "nile-supply",
  });
  expect(withOrder.state).toBe("available");
  expect(withOrder.offerId).toBe("offer-nile");
  expect(withOrder.price).toBe(301500);
});
