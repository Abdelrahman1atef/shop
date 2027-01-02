// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { apply } from "@shop/shared/data/shop_commands";
import { orderTotal, shopSchema, total, type Order, type Shop } from "@shop/shared/domain/shop";
import { orderValue } from "@shop/shared/domain/customers";
import { salesReport } from "@shop/shared/domain/sales";

/**
 * What an order was worth is one question with one answer.
 *
 * An order now records the total it was charged, and every screen reads that number through one
 * helper. An order placed before totals were recorded has none, and the helper adds up its parts
 * - which is exactly how it was charged. The point of the helper is that no screen adds an order
 * up for itself any more, so the screens cannot disagree about what a buyer paid.
 */

const delivery = {
  recipient: "Test",
  city: "Giza",
  district: "Dokki",
  address: "25 Sample Street",
  phone: "01000000000",
  notes: "Reception",
};

const order = (over: Partial<Order>): Order =>
  ({
    id: "K-1",
    date: "2027-01-02T09:00:00.000Z",
    stage: "Processing",
    cases: [],
    delivery,
    items: [
      {
        id: "p-1",
        offerId: "o-1",
        quantity: 1,
        name: "Line",
        image: 0,
        price: 479500,
        owner: "admin",
      },
    ],
    deliveryFee: 9500,
    ...over,
  }) as unknown as Order;

const placed = (): Shop =>
  apply(shopSchema.parse({ ...seed(), cart: [{ id: "D101", quantity: 2 }] }), {
    type: "checkout",
    date: "2027-01-02T10:00:00.000Z",
    remember: false,
    delivery,
  });

describe("orderTotal", () => {
  it("reads the total the order recorded", () => {
    // The parts would add to 492500; the recorded total is what the buyer was charged, so it wins.
    expect(orderTotal(order({ districtFee: 3500, grandTotal: 480000 }))).toBe(480000);
  });

  it("adds up an order placed before totals were recorded", () => {
    expect(orderTotal(order({ districtFee: 3500 }))).toBe(479500 + 9500 + 3500);
    expect(orderTotal(order({ districtFee: undefined }))).toBe(479500 + 9500);
  });

  it("is what a customer's spend counts", () => {
    expect(orderValue(order({ districtFee: 3500, grandTotal: 480000 }))).toBe(480000);
    expect(orderValue(order({ districtFee: 3500 }))).toBe(479500 + 9500 + 3500);
  });
});

describe("a placed order records its total", () => {
  it("writes the amount it charged, district fee included", () => {
    const order = placed().orders[0]!;
    expect(order.grandTotal).toBe(
      total(order.items) + (order.deliveryFee ?? 0) + (order.districtFee ?? 0),
    );
    expect(order.grandTotal).toBe(orderTotal(order));
  });
});

describe("the admin's revenue view", () => {
  it("counts district fees as their own amount, apart from product value", () => {
    const shop = placed();
    const sold = shop.orders.filter((order) => !order.cancelledAt);
    const report = salesReport(shop, "admin");
    const fees = sold.reduce((sum, order) => sum + (order.districtFee ?? 0), 0);
    // The fee the buyer paid is a real amount, and it sits beside product value, not inside it.
    expect(fees).toBeGreaterThan(0);
    expect(report.districtFees).toBe(fees);
    expect(report.gross).toBe(sold.reduce((sum, order) => sum + total(order.items), 0));
  });

  it("leaves district fees out of a seller's report", () => {
    // The fee is collected for the delivery area, so it is not a seller's money.
    expect(salesReport(placed(), "supplier").districtFees).toBe(0);
  });
});
