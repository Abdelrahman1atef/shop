// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";

/**
 * SUPPLIER-MANAGEMENT: suspending a supplier is a pause, not a delete.
 *
 * The supplier keeps its terms, its listings and its history; what stops is the offer. The
 * suspension records the offers it took so resuming puts back exactly those, and a cart line
 * that outlived the suspension is refused where an order is written rather than quietly
 * shipped from a supplier the shop has stopped selling.
 */

const baseline = (): Shop => migrate(seed()).shop;

/** A shop with two suppliers' offers on one product, one of them already hidden. */
function withOffers(): Shop {
  const shop = baseline();
  return {
    ...shop,
    products: shop.products.map((product) =>
      product.id !== "D101"
        ? product
        : {
            ...product,
            offers: [
              {
                id: "D101@nile-supply",
                productId: "D101",
                supplier: "nile-supply",
                price: 125000,
                stock: 20,
                sku: "D101-NIL",
                status: "Published" as const,
                version: 1,
              },
              {
                id: "D101@cairo-dental",
                productId: "D101",
                supplier: "cairo-dental",
                price: 130000,
                stock: 5,
                sku: "D101-CAI",
                status: "Published" as const,
                version: 1,
              },
            ],
          },
    ),
    orders: [
      {
        id: "1051",
        date: "2026-12-10",
        stage: "Delivered",
        cases: [],
        deliveryFee: 2500,
        delivery: {
          recipient: "Dr. Nour Hassan",
          phone: "01000000000",
          city: "Cairo",
          district: "Maadi",
          address: "12 El Nasr Street",
          notes: "",
        },
        shipments: [
          {
            supplier: "nile-supply",
            stage: "Delivered",
            deliveryFee: 2500,
            feeSource: "zone",
            items: [
              {
                offerId: "D101@nile-supply",
                productId: "D101",
                supplier: "nile-supply",
                sku: "D101-NIL",
                name: "Filtek Universal Composite A2",
                image: 0,
                price: 125000,
                quantity: 1,
              },
            ],
            returns: [],
          },
        ],
        items: [
          {
            id: "D101",
            offerId: "D101@nile-supply",
            name: "Filtek Universal Composite A2",
            image: 0,
            price: 125000,
            quantity: 1,
            owner: "supplier" as const,
          },
        ],
      },
      ...shop.orders,
    ],
  };
}

const suspend = (shop: Shop, supplier: string) =>
  apply(shop, {
    type: "supplierStatus",
    role: "admin",
    supplier,
    status: "suspended",
  });

const resume = (shop: Shop, supplier: string) =>
  apply(shop, {
    type: "supplierStatus",
    role: "admin",
    supplier,
    status: "active",
  });

const offersOf = (shop: Shop) =>
  new Map(
    shop.products
      .flatMap((product) => product.offers ?? [])
      .map((offer) => [offer.id, offer.status] as const),
  );

describe("SUPPLIER-MANAGEMENT suspend and resume", () => {
  it("SUPPLIER-MANAGEMENT takes only the published offers off the shelf, and records them", () => {
    const before = withOffers();
    // Every published offer this supplier had, which is what a suspension takes.
    const published = before.products
      .flatMap((product) => product.offers ?? [])
      .filter((offer) => offer.supplier === "nile-supply" && offer.status === "Published")
      .map((offer) => offer.id);
    expect(published).toContain("D101@nile-supply");
    const shop = suspend(before, "nile-supply");
    const offers = offersOf(shop);
    expect(offers.get("D101@nile-supply")).toBe("Hidden");
    // Another supplier's listing is untouched.
    expect(offers.get("D101@cairo-dental")).toBe("Published");
    const supplier = shop.suppliers!.find((row) => row.id === "nile-supply")!;
    expect(supplier.status).toBe("suspended");
    expect(supplier.suspendedOffers).toEqual(published);
    // The terms are the supplier's own and stay as they were.
    expect(supplier.returnWindowDays).toBe(
      baseline().suppliers!.find((row) => row.id === "nile-supply")!.returnWindowDays,
    );
    // The record still satisfies the model it is stored in.
    expect(shopSchema.parse(shop).suppliers).toEqual(shop.suppliers);
  });

  it("SUPPLIER-MANAGEMENT leaves the orders it already has alone", () => {
    const before = withOffers();
    const shop = suspend(before, "nile-supply");
    expect(shop.orders).toEqual(before.orders);
  });

  it("SUPPLIER-MANAGEMENT puts back exactly what the suspension took", () => {
    const shop = withOffers();
    // An offer that was hidden before the suspension must stay hidden afterwards.
    const alreadyHidden: Shop = {
      ...shop,
      products: shop.products.map((product) =>
        product.id !== "D101"
          ? product
          : {
              ...product,
              offers: product.offers!.map((offer) =>
                offer.id === "D101@cairo-dental"
                  ? { ...offer, status: "Hidden" as const }
                  : offer,
              ),
            },
      ),
    };
    const paused = suspend(alreadyHidden, "nile-supply");
    const back = resume(paused, "nile-supply");
    const offers = offersOf(back);
    expect(offers.get("D101@nile-supply")).toBe("Published");
    expect(offers.get("D101@cairo-dental")).toBe("Hidden");
    expect(
      back.suppliers!.find((row) => row.id === "nile-supply")!.status,
    ).toBe("active");
    expect(
      back.suppliers!.find((row) => row.id === "nile-supply")!.suspendedOffers,
    ).toBeUndefined();
  });

  it("SUPPLIER-MANAGEMENT refuses a second suspension and a resume of a supplier that is selling", () => {
    const paused = suspend(withOffers(), "nile-supply");
    expect(() => suspend(paused, "nile-supply")).toThrow(
      "This supplier is already suspended.",
    );
    expect(() => resume(withOffers(), "nile-supply")).toThrow(
      "This supplier is not suspended.",
    );
    expect(() =>
      apply(withOffers(), {
        type: "supplierStatus",
        role: "supplier",
        supplier: "nile-supply",
        status: "suspended",
      } as never),
    ).toThrow("Only an admin can suspend a supplier.");
  });

  it("SUPPLIER-MANAGEMENT refuses a cart line whose supplier was suspended after it was added", () => {
    const shop = withOffers();
    const inCart: Shop = {
      ...shop,
      cart: [{ id: "D101", offerId: "D101@nile-supply", quantity: 1 }],
    };
    const checkout = {
      type: "checkout",
      date: "2026-12-20T10:00:00.000Z",
      remember: false,
      delivery: {
        recipient: "New buyer",
        phone: "01555555555",
        city: "Cairo",
        district: "Maadi",
        address: "5 Road 9",
        notes: "",
      },
    } as const;
    // While the supplier sells, the line goes through.
    expect(apply(inCart, checkout).orders[0]!.id).toBe("1052");
    // After the suspension the same line is refused rather than shipped from a paused supplier.
    expect(() => apply(suspend(inCart, "nile-supply"), checkout)).toThrow(ShopError);
    expect(() => apply(suspend(inCart, "nile-supply"), checkout)).toThrow(
      "One of these items is no longer offered. Remove it and try again.",
    );
  });
});
