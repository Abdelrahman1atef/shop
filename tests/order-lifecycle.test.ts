import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
import { salesReport } from "@shop/shared/domain/sales";
import {
  cancelRefusal,
  cancelWindowEnds,
  orderStatus,
  returnWindowEnds,
  shipsOn,
  supportCaseRef,
} from "@shop/shared/domain/order_service";
import { defaultSuppliers } from "@shop/shared/domain/suppliers";

/**
 * ORDER-LIFECYCLE: what a customer can do to an order after placing it, and what the commands
 * refuse.
 *
 * The rules come from the main project's specs: a 30-minute self-cancel (F04 FR-ORD-001), a
 * return window that belongs to the supplier who shipped (F09 FR-RET-001/002), and a customer
 * service case with a reference and a date for each action (F12 FR-WEB-SS06).
 */

const delivery = {
  recipient: "Test",
  city: "Giza",
  district: "Dokki",
  address: "25 Sample Street",
  phone: "01000000000",
  notes: "Reception",
};
const placedAt = "2026-12-20T10:00:00.000Z";

/**
 * Who is asking. The command layer refuses an order that belongs to another account, so a
 * customer action names the number the order carries - the same actor the storefront builds from
 * its session. A guest has no actor at all, which is what makes the refusal test below meaningful.
 */
const customer = { phone: delivery.phone };

/** The seed with one order placed at `date`: the same path the checkout screen takes. */
function placed(date = placedAt): Shop {
  const shop = shopSchema.parse({ ...seed(), cart: [{ id: "D101", quantity: 2 }] });
  return apply(shop, {
    type: "checkout",
    date,
    remember: false,
    delivery,
  });
}

/** That order, moved to Delivered through the two admin steps the order board offers. */
function delivered(date = placedAt): Shop {
  const shop = placed(date);
  const id = shop.orders[0].id;
  const shipped = apply(shop, {
    type: "advance",
    role: "admin",
    id,
    stage: "Processing",
    date: "2026-12-20T12:00:00.000Z",
  });
  return apply(shipped, {
    type: "advance",
    role: "admin",
    id,
    stage: "Shipped",
    date: "2026-12-21T12:00:00.000Z",
  });
}

const stockOf = (shop: Shop, id: string) =>
  shop.products.find((product) => product.id === id)!.stock;

describe("ORDER-LIFECYCLE self-cancel", () => {
  it("cancels inside the window, gives the stock back and opens a case", () => {
    const shop = placed();
    const order = shop.orders[0];
    const before = stockOf(shop, "D101");
    const cancelled = apply(shop, {
      type: "cancel",
      actor: customer,
      id: order.id,
      date: "2026-12-20T10:20:00.000Z",
    });
    expect(cancelled.orders[0].cancelledAt).toBe("2026-12-20T10:20:00.000Z");
    expect(cancelled.orders[0].cases).toEqual([
      { kind: "cancel", ref: "SR-1049-C1", at: "2026-12-20T10:20:00.000Z" },
    ]);
    expect(stockOf(cancelled, "D101")).toBe(before + 2);
    expect(orderStatus(cancelled.orders[0])).toBe("Cancelled");
  });

  it("refuses a cancel after the 30-minute window", () => {
    const shop = placed();
    expect(() =>
      apply(shop, {
        type: "cancel",
        actor: customer,
        id: shop.orders[0].id,
        date: "2026-12-20T10:31:00.000Z",
      }),
    ).toThrow(/30-minute cancellation window/);
    // The last second of the window is still inside it.
    expect(
      apply(shop, {
        type: "cancel",
        actor: customer,
        id: shop.orders[0].id,
        date: "2026-12-20T10:30:00.000Z",
      }).orders[0].cancelledAt,
    ).toBe("2026-12-20T10:30:00.000Z");
  });

  it("refuses a cancel once the order has shipped, and a second cancel", () => {
    const shop = delivered();
    expect(() =>
      apply(shop, {
        type: "cancel",
        actor: customer,
        id: shop.orders[0].id,
        date: "2026-12-21T13:00:00.000Z",
      }),
    ).toThrow(/cancelled before it ships/);
    const cancelled = apply(placed(), {
      type: "cancel",
      actor: customer,
      id: "1049",
      date: "2026-12-20T10:05:00.000Z",
    });
    expect(() =>
      apply(cancelled, {
        type: "cancel",
        actor: customer,
        id: "1049",
        date: "2026-12-20T10:06:00.000Z",
      }),
    ).toThrow(/already cancelled/);
  });

  it("keeps a cancelled order out of the sales report", () => {
    const shop = placed();
    const before = salesReport(shop, "admin").gross;
    const value = shop.orders[0].items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const cancelled = apply(shop, {
      type: "cancel",
      actor: customer,
      id: shop.orders[0].id,
      date: "2026-12-20T10:10:00.000Z",
    });
    expect(salesReport(cancelled, "admin").gross).toBe(before - value);
    expect(
      salesReport(cancelled, "admin").orders.some((order) => order.id === "1049"),
    ).toBe(false);
  });

  it("will not move a cancelled order to the next stage", () => {
    const cancelled = apply(placed(), {
      type: "cancel",
      actor: customer,
      id: "1049",
      date: "2026-12-20T10:05:00.000Z",
    });
    expect(() =>
      apply(cancelled, {
        type: "advance",
        role: "admin",
        id: "1049",
        stage: "Processing",
        date: "2026-12-20T11:00:00.000Z",
      }),
    ).toThrow(/cancelled/);
  });
});

describe("ORDER-LIFECYCLE returns", () => {
  it("records a return request on a delivered line and opens a case", () => {
    const shop = delivered();
    const order = shop.orders[0];
    const shipment = order.shipments![0];
    const item = shipment.items[0];
    const asked = apply(shop, {
      type: "returnRequest",
      actor: customer,
      orderId: order.id,
      offerId: item.offerId,
      quantity: 1,
      reason: "Seal was broken",
      date: "2026-12-22T09:00:00.000Z",
    });
    const askedShipment = asked.orders[0].shipments![0];
    expect(askedShipment.returns).toHaveLength(1);
    expect(askedShipment.returns[0]).toMatchObject({
      sku: item.sku,
      quantity: 1,
      status: "Requested",
      reason: "Seal was broken",
    });
    expect(asked.orders[0].cases[0]).toMatchObject({
      kind: "return",
      ref: "SR-1049-R1",
      sku: item.sku,
    });
  });

  it("refuses a return before delivery, outside the window and over the quantity", () => {
    const shop = delivered();
    const order = shop.orders[0];
    const item = order.shipments![0].items[0];
    const ask = (date: string, quantity = 1) => ({
      type: "returnRequest" as const,
      actor: customer,
      orderId: order.id,
      offerId: item.offerId,
      quantity,
      reason: "Not the right size",
      date,
    });
    expect(() => apply(shop, ask("2026-12-21T09:00:00.000Z"))).toThrow(
      /before the shipment was delivered/,
    );
    // Kelancare Supply's own window is 14 days from the delivery on 21 December.
    expect(() => apply(shop, ask("2027-01-10T09:00:00.000Z"))).toThrow(
      /return window for this shipment has closed/,
    );
    expect(() => apply(shop, ask("2026-12-22T09:00:00.000Z", 3))).toThrow(
      /return quantity/,
    );
    expect(() =>
      apply(shop, { ...ask("2026-12-22T09:00:00.000Z"), reason: "x" }),
    ).toThrow(/reason for the return/);
  });

  it("counts a line's earlier live returns against what is left", () => {
    const shop = delivered();
    const order = shop.orders[0];
    const item = order.shipments![0].items[0];
    const once = apply(shop, {
      type: "returnRequest",
      actor: customer,
      orderId: order.id,
      offerId: item.offerId,
      quantity: 2,
      reason: "Two boxes arrived open",
      date: "2026-12-22T09:00:00.000Z",
    });
    expect(() =>
      apply(once, {
        type: "returnRequest",
        actor: customer,
        orderId: order.id,
        offerId: item.offerId,
        quantity: 1,
        reason: "One more box",
        date: "2026-12-22T10:00:00.000Z",
      }),
    ).toThrow(/return quantity/);
  });

  it("refuses a return on a cancelled order", () => {
    const shop = delivered();
    const order = shop.orders[0];
    const item = order.shipments![0].items[0];
    const cancelled = shopSchema.parse({
      ...shop,
      orders: shop.orders.map((row) => ({
        ...row,
        cancelledAt: "2026-12-21T13:00:00.000Z",
      })),
    });
    expect(() =>
      apply(cancelled, {
        type: "returnRequest",
        actor: customer,
        orderId: order.id,
        offerId: item.offerId,
        quantity: 1,
        reason: "Seal was broken",
        date: "2026-12-22T09:00:00.000Z",
      }),
    ).toThrow(/was cancelled/);
  });

  it("lets staff decide a customer's return request", () => {
    const shop = delivered();
    const order = shop.orders[0];
    const item = order.shipments![0].items[0];
    const asked = apply(shop, {
      type: "returnRequest",
      actor: customer,
      orderId: order.id,
      offerId: item.offerId,
      quantity: 1,
      reason: "Seal was broken",
      date: "2026-12-22T09:00:00.000Z",
    });
    const accepted = apply(asked, {
      type: "returnStatus",
      role: "admin",
      supplier: order.shipments![0].supplier,
      orderId: order.id,
      offerId: item.offerId,
      sku: item.sku,
      at: "2026-12-22T09:00:00.000Z",
      status: "Accepted",
    });
    expect(accepted.orders[0].shipments![0].returns[0].status).toBe("Accepted");
    expect(() =>
      apply(accepted, {
        type: "returnStatus",
        role: "supplier",
        supplier: order.shipments![0].supplier,
        orderId: order.id,
        offerId: item.offerId,
        sku: item.sku,
        at: "2026-12-22T09:00:00.000Z",
        status: "Rejected",
      }),
    ).toThrow(ShopError);
  });
});

describe("ORDER-LIFECYCLE complaints", () => {
  it("opens a case with a reference, a date and the words the customer wrote", () => {
    const shop = placed();
    const noted = apply(shop, {
      type: "complaint",
      orderId: shop.orders[0].id,
      note: "The box arrived crushed",
      date: "2026-12-20T10:40:00.000Z",
    });
    expect(noted.orders[0].cases).toEqual([
      {
        kind: "complaint",
        ref: "SR-1049-P1",
        at: "2026-12-20T10:40:00.000Z",
        note: "The box arrived crushed",
      },
    ]);
    expect(() =>
      apply(shop, {
        type: "complaint",
        orderId: shop.orders[0].id,
        note: "  ",
        date: "2026-12-20T10:40:00.000Z",
      }),
    ).toThrow(/reason for the complaint/);
  });
});

describe("ORDER-LIFECYCLE the facts the screens read", () => {
  it("closes the cancel window 30 minutes after the order was placed", () => {
    const order = placed().orders[0];
    expect(cancelWindowEnds(order)).toBe(Date.parse(placedAt) + 30 * 60 * 1000);
    expect(cancelRefusal(order, "2026-12-20T10:29:00.000Z")).toBeUndefined();
    expect(cancelRefusal(order, "2026-12-20T10:31:00.000Z")).toBe("closed");
    expect(
      cancelRefusal({ ...order, cancelledAt: placedAt }, placedAt),
    ).toBe("cancelled");
    expect(cancelRefusal(delivered().orders[0], placedAt)).toBe("moved");
  });

  it("opens the return window at delivery, for the supplier's own days", () => {
    const shipment = delivered().orders[0].shipments![0];
    const supplier = defaultSuppliers().find(
      (row) => row.id === shipment.supplier,
    );
    expect(returnWindowEnds(shipment, supplier)).toBe(
      Date.parse("2026-12-21T12:00:00.000Z") + 14 * 24 * 60 * 60 * 1000,
    );
  });

  it("turns a supplier's published prep days into the day the order leaves", () => {
    const supplier = defaultSuppliers().find((row) => row.id === "delta-dental");
    expect(shipsOn(placedAt, supplier)).toBe("2026-12-23T10:00:00.000Z");
  });

  it("numbers each kind of case on its own", () => {
    const shop = placed();
    const id = shop.orders[0].id;
    const noted = apply(shop, {
      type: "complaint",
      orderId: id,
      note: "The box arrived crushed",
      date: "2026-12-20T10:05:00.000Z",
    });
    expect(supportCaseRef(noted.orders[0], "complaint")).toBe("SR-1049-P2");
    expect(supportCaseRef(noted.orders[0], "cancel")).toBe("SR-1049-C1");
  });
});
