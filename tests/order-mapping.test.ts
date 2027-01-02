import { describe, expect, it } from "vitest";
import { orderFromApi } from "../packages/shared/src/features/orders/data/data_source/remote/order_mapping";
import type { Order as ApiOrder } from "@shop/contract/orders";

/**
 * The order the API serves, in the shape the order screens draw.
 *
 * The confirmation screen and the history are views of the server's order, so this mapping is
 * what a buyer actually reads after paying: the number, what was in it, and where it is going.
 */
const seller = {
  id: "kelancare-supply",
  name: "Kelancare Supply",
  ar: "كيلان كير سبلاي",
  initials: "KS",
  fee: 4500,
  prepDays: 1,
  rating: 4.9,
  area: "Cairo & Giza",
  returnWindowDays: 14,
  returnPolicy: "Unopened items in their original packaging.",
  returnPolicyAr: "المنتجات غير المفتوحة بغلافها الأصلي.",
  status: "ACTIVE" as const,
};

const line = {
  id: "line-1",
  offerId: "offer-1",
  productId: "p-3m-z350",
  name: "Z350 XT Universal Restorative",
  ar: "حشو زد ٣٥٠",
  brand: "3M",
  image: null,
  packLabel: null,
  options: {},
  unitPrice: 125000,
  quantity: 2,
  lineTotal: 250000,
  taxBps: 1400,
  taxAmount: 35000,
  reviewed: false,
};

const apiOrder: ApiOrder = {
  id: "ord-1",
  number: "KC-1041",
  stage: "PROCESSING",
  placedBy: { id: "cust-1", name: "Nile Smile Dental Clinic", phone: "+201010000000" },
  address: {
    recipient: "Nile Smile Dental Clinic",
    phone: "+201010000000",
    country: "Egypt",
    city: "Cairo",
    district: "Maadi",
    address: "12 Nile street",
    notes: "",
    isDefault: false,
  },
  shipments: [
    {
      id: "ship-1",
      supplier: seller,
      stage: "PROCESSING",
      deliveryFee: 3500,
      subtotal: 250000,
      lines: [line],
      shippedAt: null,
      deliveredAt: null,
      receivedAt: null,
      version: 1,
    },
  ],
  cases: [
    {
      id: "case-1",
      kind: "COMPLAINT",
      ref: "SR-1041-1",
      status: "OPEN",
      offerId: null,
      quantity: null,
      note: "Box arrived open.",
      at: "2027-01-01T10:00:00.000Z",
    },
  ],
  paymentMethod: "COD",
  paymentState: "NONE",
  subtotal: 250000,
  discountTotal: 0,
  taxTotal: 35000,
  deliveryFee: 3500,
  districtFee: 3500,
  grandTotal: 292000,
  currency: "EGP",
  selfCancelUntil: null,
  cancelledAt: null,
  createdAt: "2027-01-01T09:59:00.000Z",
  version: 1,
};

describe("ORDERS an API order on the screens", () => {
  it("ORDERS keeps the number's identity and the stage the buyer is told", () => {
    const order = orderFromApi(apiOrder);
    expect(order.id).toBe("ord-1");
    expect(order.date).toBe("2027-01-01T09:59:00.000Z");
    expect(order.stage).toBe("Processing");
  });

  it("ORDERS lists what was bought, with the listing it was bought from", () => {
    const order = orderFromApi(apiOrder);
    expect(order.items).toHaveLength(1);
    expect(order.items[0]).toMatchObject({
      id: "p-3m-z350",
      offerId: "offer-1",
      quantity: 2,
      price: 125000,
      name: "Z350 XT Universal Restorative",
    });
    // The API carries no SKU, so the listing's id stands where one would be.
    expect(order.shipments?.[0].items[0].sku).toBe("offer-1");
  });

  it("ORDERS keeps the fee it was charged, and the address it goes to", () => {
    const order = orderFromApi(apiOrder);
    expect(order.shipments?.[0].feeSource).toBe("imported");
    expect(order.deliveryFee).toBe(3500);
    // The district's fee is its own amount on the order, not folded into the shipments' fees.
    expect(order.districtFee).toBe(3500);
    expect(order.delivery?.district).toBe("Maadi");
    expect(order.delivery?.phone).toBe("+201010000000");
  });

  it("ORDERS carries the cases the buyer raised", () => {
    const order = orderFromApi(apiOrder);
    expect(order.cases).toHaveLength(1);
    expect(order.cases[0]).toMatchObject({ kind: "complaint", ref: "SR-1041-1" });
  });
});
