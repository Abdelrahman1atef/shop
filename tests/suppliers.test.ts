// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { apply } from "@shop/shared/data/shop_commands";
import { supplierReport } from "@shop/shared/domain/sales";

import type { Shop } from "@shop/shared/domain/shop";

const baseline = (): Shop => migrate(seed()).shop;

/** A delivered two-supplier order, so returns and reporting have something to work on. */
function deliveredOrder(): { shop: Shop; orderId: string; offerIds: string[] } {
  const base = baseline();
  const shop: Shop = {
    ...base,
    cart: [
      { id: "D101", quantity: 2, offerId: "D101@kelancare-supply" },
      { id: "D102", quantity: 2, offerId: "D102@nile-supply" },
    ],
  };
  const placed = apply(shop, {
    type: "checkout",
    date: "2026-12-01T10:00:00.000Z",
    delivery: {
      recipient: "Nour",
      phone: "+201000000000",
      city: "Cairo",
      district: shop.zones[0].name,
      address: "12 Nile Street",
      notes: "",
    },
  } as never);
  const shipped = apply(placed, {
    type: "advance",
    role: "admin",
    id: placed.orders[0].id,
    stage: "Processing",
    date: "2026-12-02T10:00:00.000Z",
  } as never);
  const delivered = apply(shipped, {
    type: "advance",
    role: "admin",
    id: shipped.orders[0].id,
    stage: "Shipped",
    date: "2026-12-03T10:00:00.000Z",
  } as never);
  const order = delivered.orders[0];
  return {
    shop: delivered,
    orderId: order.id,
    offerIds: (order.shipments ?? []).flatMap((shipment) =>
      shipment.items.map((item) => item.offerId),
    ),
  };
}

describe("SUPPLIER isolation", () => {
  it("SUPPLIER reports only the lines that belong to that supplier", () => {
    const { shop, orderId } = deliveredOrder();
    const kelancare = supplierReport(shop, "kelancare-supply");
    const nile = supplierReport(shop, "nile-supply");
    expect(kelancare.orders.map((order) => order.id)).toContain(orderId);
    expect(nile.orders.map((order) => order.id)).toContain(orderId);
    const kelancareOrder = kelancare.orders.find((order) => order.id === orderId)!;
    const nileOrder = nile.orders.find((order) => order.id === orderId)!;
    expect(kelancareOrder.items.map((item) => item.id)).toEqual(["D101"]);
    expect(nileOrder.items.map((item) => item.id)).toEqual(["D102"]);
    // Nothing from the other supplier leaks into either report for that order.
    expect(nileOrder.items.some((item) => item.id === "D101")).toBe(false);
    // A supplier with no orders of its own sees nothing, not somebody else's numbers.
    const delta = supplierReport(shop, "delta-dental");
    expect(delta.gross).toBe(0);
    expect(delta.orders).toEqual([]);
  });

  it("SUPPLIER can only touch its own shipment", () => {
    const { shop, orderId } = deliveredOrder();
    const nileLine = (shop.orders[0].shipments ?? []).find(
      (shipment) => shipment.supplier === "nile-supply",
    )!.items[0];
    // The workspace identity decides, not the caller's claim: Nile Supply cannot return a line
    // that belongs to Kelancare Supply, whatever it puts in the action.
    expect(() =>
      apply(shop, {
        type: "return",
        role: "supplier",
        supplier: "kelancare-supply",
        orderId,
        offerId: "D101@kelancare-supply",
        quantity: 1,
        reason: "Wrong item",
        date: "2026-12-05T10:00:00.000Z",
      } as never),
    ).toThrow(/another supplier/);
    expect(nileLine.offerId).toBe("D102@nile-supply");
  });

  it("SUPPLIER keeps every offer owned by exactly one of the four suppliers", () => {
    const shop = baseline();
    for (const offer of shop.products.flatMap((product) => product.offers ?? [])) {
      expect(shop.suppliers?.map((supplier) => supplier.id)).toContain(offer.supplier);
      expect(offer.id).toBe(`${offer.productId}@${offer.supplier}`);
    }
  });
});

describe("SUPPLIER returns", () => {
  it("RETURN records an item-level return inside the supplier's window", () => {
    const { shop, orderId, offerIds } = deliveredOrder();
    const next = apply(shop, {
      type: "return",
      role: "supplier",
      supplier: "nile-supply",
      orderId,
      offerId: "D102@nile-supply",
      quantity: 1,
      reason: "Damaged pack",
      date: "2026-12-06T10:00:00.000Z",
    } as never);
    const shipment = (next.orders[0].shipments ?? []).find(
      (candidate) => candidate.supplier === "nile-supply",
    )!;
    expect(shipment.returns).toHaveLength(1);
    expect(shipment.returns[0]).toMatchObject({
      quantity: 1,
      reason: "Damaged pack",
      status: "Requested",
    });
    // The other supplier's shipment is untouched.
    const other = (next.orders[0].shipments ?? []).find(
      (candidate) => candidate.supplier === "kelancare-supply",
    )!;
    expect(other.returns).toEqual([]);
    expect(offerIds).toContain("D102@nile-supply");
  });

  it("RETURN refuses a return after the supplier's window closes", () => {
    const { shop, orderId } = deliveredOrder();
    // Kelancare allows 14 days from delivery; this is day 20.
    expect(() =>
      apply(shop, {
        type: "return",
        role: "supplier",
        supplier: "nile-supply",
        orderId,
        offerId: "D102@nile-supply",
        quantity: 1,
        reason: "Damaged pack",
        date: "2026-12-23T10:00:00.000Z",
      } as never),
    ).toThrow(/window/);
  });

  it("RETURN refuses more units than were bought and not already returned", () => {
    const { shop, orderId } = deliveredOrder();
    const once = apply(shop, {
      type: "return",
      role: "supplier",
      supplier: "nile-supply",
      orderId,
      offerId: "D102@nile-supply",
      quantity: 2,
      reason: "Damaged pack",
      date: "2026-12-06T10:00:00.000Z",
    } as never);
    expect(() =>
      apply(once, {
        type: "return",
        role: "supplier",
        supplier: "nile-supply",
        orderId,
        offerId: "D102@nile-supply",
        quantity: 1,
        reason: "Damaged pack",
        date: "2026-12-07T10:00:00.000Z",
      } as never),
    ).toThrow(/return quantity/);
  });

  it("RETURN is refused before delivery", () => {
    const { shop, orderId } = deliveredOrder();
    const early = {
      ...shop,
      orders: shop.orders.map((order) => ({
        ...order,
        shipments: (order.shipments ?? []).map((shipment) => ({
          ...shipment,
          stage: "Shipped" as const,
        })),
      })),
    };
    expect(() =>
      apply(early, {
        type: "return",
        role: "supplier",
        supplier: "nile-supply",
        orderId,
        offerId: "D102@nile-supply",
        quantity: 1,
        reason: "Damaged pack",
        date: "2026-12-06T10:00:00.000Z",
      } as never),
    ).toThrow(/after delivery/);
  });
});

describe("SUPPLIER ownership preservation", () => {
  it("OWNERSHIP keeps each supplier's own price and stock through a catalogue change", () => {
    const shop = baseline();
    const product = shop.products.find((candidate) => candidate.id === "D101")!;
    const before = (product.offers ?? []).map((offer) => ({ ...offer }));
    const changed = apply(shop, {
      type: "save",
      role: "admin",
      existing: product,
      data: { ...product, price: product.price + 500 },
    } as never);
    const after = changed.products.find((candidate) => candidate.id === "D101")!;
    for (const offer of before) {
      const now = (after.offers ?? []).find((candidate) => candidate.id === offer.id)!;
      if (offer.supplier === "kelancare-supply") {
        expect(now.price).toBe(offer.price + 500);
      } else {
        expect(now.price).toBe(offer.price);
        expect(now.stock).toBe(offer.stock);
      }
    }
  });
});

describe("SUPPLIER return lifecycle", () => {
  it("RETURN refuses a return dated before the shipment was delivered", () => {
    const { shop, orderId } = deliveredOrder();
    expect(() =>
      apply(shop, {
        type: "return",
        role: "supplier",
        supplier: "nile-supply",
        orderId,
        offerId: "D102@nile-supply",
        quantity: 1,
        reason: "Damaged pack",
        date: "2026-11-30T10:00:00.000Z",
      } as never),
    ).toThrow(/before the shipment was delivered/);
  });

  it("RETURN frees the allowance again when a request is rejected", () => {
    const { shop, orderId } = deliveredOrder();
    const requested = apply(shop, {
      type: "return",
      role: "supplier",
      supplier: "nile-supply",
      orderId,
      offerId: "D102@nile-supply",
      quantity: 2,
      reason: "Damaged pack",
      date: "2026-12-06T10:00:00.000Z",
    } as never);
    const entry = requested.orders[0].shipments!.find(
      (shipment) => shipment.supplier === "nile-supply",
    )!.returns[0];
    const rejected = apply(requested, {
      type: "returnStatus",
      role: "supplier",
      supplier: "nile-supply",
      orderId,
      offerId: "D102@nile-supply",
      sku: entry.sku,
      at: entry.at,
      status: "Rejected",
    } as never);
    const again = apply(rejected, {
      type: "return",
      role: "supplier",
      supplier: "nile-supply",
      orderId,
      offerId: "D102@nile-supply",
      quantity: 2,
      reason: "Second attempt",
      date: "2026-12-07T10:00:00.000Z",
    } as never);
    const shipment = again.orders[0].shipments!.find(
      (candidate) => candidate.supplier === "nile-supply",
    )!;
    expect(shipment.returns.filter((row) => row.status !== "Rejected")).toHaveLength(1);
    // The rejected request no longer counts against the allowance.
    expect(supplierReport(again, "nile-supply").returnedUnits).toBe(2);
  });

  it("RETURN status only moves forward", () => {
    const { shop, orderId } = deliveredOrder();
    const requested = apply(shop, {
      type: "return",
      role: "supplier",
      supplier: "nile-supply",
      orderId,
      offerId: "D102@nile-supply",
      quantity: 1,
      reason: "Damaged pack",
      date: "2026-12-06T10:00:00.000Z",
    } as never);
    const entry = requested.orders[0].shipments!.find(
      (shipment) => shipment.supplier === "nile-supply",
    )!.returns[0];
    expect(() =>
      apply(requested, {
        type: "returnStatus",
        role: "supplier",
        supplier: "nile-supply",
        orderId,
        offerId: "D102@nile-supply",
        sku: entry.sku,
        at: entry.at,
        status: "Received",
      } as never),
    ).toThrow(/does not follow/);
  });
});
