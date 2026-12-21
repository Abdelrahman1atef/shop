// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { demoShop } from "@shop/shared/data/demo/index";
import { apply } from "@shop/shared/data/shop_commands";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";
import {
  deliveredLine,
  productRating,
  productReviews,
  reviewKey,
} from "@shop/shared/domain/ratings";

/**
 * RATINGS: a review is a delivered line's, once.
 *
 * The storefront has no signed-in identity, so a review cannot be tied to a person; it is tied to
 * the thing that cannot be faked, which is the order line that was actually delivered. These
 * tests hold that line: no delivery, no review; one review per line; and the number the product
 * page prints is the mean of what was written.
 */

const delivery = {
  recipient: "Test",
  city: "Giza",
  district: "Dokki",
  address: "25 Sample Street",
  phone: "01000000000",
  notes: "Reception",
};

const placed = (date = "2026-12-20T10:00:00.000Z"): Shop =>
  apply(shopSchema.parse({ ...seed(), cart: [{ id: "D101", quantity: 2 }] }), {
    type: "checkout",
    date,
    remember: false,
    delivery,
  });

const delivered = (date = "2026-12-20T10:00:00.000Z"): Shop => {
  const shop = placed(date);
  const id = shop.orders[0].id;
  return apply(
    apply(shop, {
      type: "advance",
      role: "admin",
      id,
      stage: "Processing",
      date: "2026-12-20T11:00:00.000Z",
    }),
    {
      type: "advance",
      role: "admin",
      id,
      stage: "Shipped",
      date: "2026-12-20T12:00:00.000Z",
    },
  );
};

const firstLine = (shop: Shop) => shop.orders[0].shipments![0].items[0];

const rate = (
  shop: Shop,
  rating: number,
  extra: { text?: string; date?: string; offerId?: string } = {},
) =>
  apply(shop, {
    type: "rate",
    orderId: shop.orders[0].id,
    offerId: extra.offerId ?? firstLine(shop).offerId,
    rating,
    text: extra.text,
    date: extra.date ?? "2026-12-21T10:00:00.000Z",
  });

describe("RATINGS a review belongs to a delivered line", () => {
  it("RATINGS refuses a review before the line was delivered", () => {
    const shop = placed();
    expect(deliveredLine(shop.orders[0], firstLine(shop).offerId)).toBeUndefined();
    expect(() => rate(shop, 5)).toThrow(/after delivery/);
  });

  it("RATINGS accepts one on a delivered line and records it against that line", () => {
    const shop = delivered();
    const item = firstLine(shop);
    expect(deliveredLine(shop.orders[0], item.offerId)).toBeDefined();
    const rated = rate(shop, 5, { text: "  وصل بسرعة  " });
    expect(rated.reviews).toHaveLength(1);
    expect(rated.reviews[0]).toMatchObject({
      orderId: shop.orders[0].id,
      offerId: item.offerId,
      productId: item.productId,
      rating: 5,
      text: "وصل بسرعة",
      at: "2026-12-21T10:00:00.000Z",
    });
  });

  it("RATINGS allows one review per line and no second one", () => {
    const rated = rate(delivered(), 4);
    expect(() => rate(rated, 5)).toThrow(/already reviewed/);
  });

  it("RATINGS refuses a rating outside one to five, and a note too short to be one", () => {
    const shop = delivered();
    expect(() => rate(shop, 0)).toThrow(/1 to 5/);
    expect(() => rate(shop, 6)).toThrow(/1 to 5/);
    expect(() => rate(shop, 4.5)).toThrow(/1 to 5/);
    expect(() => rate(shop, 4, { text: "ok" })).toThrow(/few words/);
  });

  it("RATINGS refuses a review dated before the delivery it describes", () => {
    const shop = delivered();
    expect(() =>
      rate(shop, 5, { date: "2026-12-19T10:00:00.000Z" }),
    ).toThrow(/date/);
  });

  it("RATINGS refuses a review of a line that is not on the order", () => {
    const shop = delivered();
    expect(() =>
      rate(shop, 5, { offerId: "D999@kelancare-supply" }),
    ).toThrow(/after delivery/);
  });
});

describe("RATINGS the number a product shows", () => {
  it("RATINGS averages the reviews a product has, and has no average without them", () => {
    const shop = delivered();
    expect(productRating(shop.reviews, "D101")).toEqual({ count: 0 });
    const one = rate(shop, 5);
    expect(productRating(one.reviews, "D101")).toEqual({ count: 1, average: 5 });
    // A second delivered order of the same product, rated lower, moves the mean.
    const again = apply(
      shopSchema.parse({ ...one, cart: [{ id: "D101", quantity: 1 }] }),
      { type: "checkout", date: "2026-12-22T10:00:00.000Z", remember: false, delivery },
    );
    const order = again.orders[0];
    const moved = apply(
      apply(
        apply(again, {
          type: "advance",
          role: "admin",
          id: order.id,
          stage: "Processing",
          date: "2026-12-22T11:00:00.000Z",
        }),
        {
          type: "advance",
          role: "admin",
          id: order.id,
          stage: "Shipped",
          date: "2026-12-22T12:00:00.000Z",
        },
      ),
      {
        type: "rate",
        orderId: order.id,
        offerId: order.shipments![0].items[0].offerId,
        rating: 4,
        date: "2026-12-23T10:00:00.000Z",
      },
    );
    expect(productRating(moved.reviews, "D101")).toEqual({
      count: 2,
      average: 4.5,
    });
    expect(productReviews(moved.reviews, "D101").map((review) => review.rating)).toEqual([
      4, 5,
    ]);
  });
});

describe("RATINGS the demo marketplace's own reviews", () => {
  it("RATINGS writes every seeded review on a delivered line, once per line", () => {
    const shop = demoShop();
    expect(shop.reviews.length).toBeGreaterThan(20);
    const orders = new Map(shop.orders.map((order) => [order.id, order]));
    const seen = new Set<string>();
    for (const review of shop.reviews) {
      const order = orders.get(review.orderId);
      expect(order, review.orderId).toBeDefined();
      const line = deliveredLine(order!, review.offerId);
      expect(line, review.orderId + " " + review.offerId).toBeDefined();
      expect(line!.item.productId).toBe(review.productId);
      expect(Date.parse(review.at)).toBeGreaterThanOrEqual(
        Date.parse(line!.shipment.deliveredAt!),
      );
      const key = reviewKey(review.orderId, review.offerId);
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(review.rating).toBeGreaterThanOrEqual(1);
      expect(review.rating).toBeLessThanOrEqual(5);
    }
  });

  it("RATINGS gives the catalogue products with a rating and others with none", () => {
    const shop = demoShop();
    const rated = new Set(shop.reviews.map((review) => review.productId));
    expect(rated.size).toBeGreaterThan(10);
    expect(rated.size).toBeLessThan(shop.products.length);
    for (const id of [...rated].slice(0, 20)) {
      const { count, average } = productRating(shop.reviews, id);
      expect(count).toBeGreaterThan(0);
      expect(average!).toBeGreaterThanOrEqual(1);
      expect(average!).toBeLessThanOrEqual(5);
    }
  });
});
