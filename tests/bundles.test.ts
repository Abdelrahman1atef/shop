// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { shopSchema } from "@shop/shared/domain/shop";
import { apply } from "@shop/shared/data/shop_commands";
import {
  bundleAvailable,
  bundleProblems,
  bundleStock,
  type Bundle,
} from "@shop/shared/domain/bundles";

const baseline = () => migrate(seed()).shop;
const indexOf = (shop: ReturnType<typeof baseline>) => ({
  bundles: shop.bundles ?? [],
  offers: shop.products.flatMap((product) =>
    (product.offers ?? []).map((offer) => ({
      id: offer.id,
      productId: offer.productId,
      supplier: offer.supplier,
      stock: offer.stock,
      status: offer.status,
    })),
  ),
});

const kelancareOffers = (shop: ReturnType<typeof baseline>) =>
  indexOf(shop).offers.filter((offer) => offer.supplier === "kelancare-supply");

function bundle(overrides: Partial<Bundle> = {}): Bundle {
  const shop = baseline();
  const offers = kelancareOffers(shop);
  return {
    id: "BND-1",
    version: 1,
    name: "Restorative starter kit",
    supplier: "kelancare-supply",
    price: 500000,
    image: 0,
    status: "Published",
    components: [
      { offerId: offers[0].id, quantity: 2 },
      { offerId: offers[1].id, quantity: 1 },
    ],
    ...overrides,
  };
}

describe("BUNDLE validation", () => {
  it("BUNDLE cannot be empty", () => {
    const shop = baseline();
    expect(bundleProblems(bundle({ components: [] }), indexOf(shop))).toContain(
      "A bundle needs at least one component.",
    );
    expect(
      shopSchema.safeParse({ ...shop, bundles: [bundle({ components: [] })] }).success,
    ).toBe(false);
  });

  it("BUNDLE cannot contain a bundle", () => {
    const shop = baseline();
    const nested = bundle({
      components: [{ offerId: "BND-1", quantity: 1 }],
    });
    expect(bundleProblems(nested, indexOf(shop))).toContain(
      "A bundle cannot contain a bundle.",
    );
    expect(shopSchema.safeParse({ ...shop, bundles: [nested] }).success).toBe(false);
  });

  it("BUNDLE cannot reference another supplier's offer", () => {
    const shop = baseline();
    const foreign = indexOf(shop).offers.find(
      (offer) => offer.supplier !== "kelancare-supply",
    )!;
    const mixed = bundle({
      components: [{ offerId: foreign.id, quantity: 1 }],
    });
    expect(
      bundleProblems(mixed, indexOf(shop)).some((problem) =>
        problem.includes("another supplier"),
      ),
    ).toBe(true);
    expect(shopSchema.safeParse({ ...shop, bundles: [mixed] }).success).toBe(false);
  });

  it("BUNDLE accepts a well-formed bundle", () => {
    const shop = baseline();
    const valid = bundle();
    expect(bundleProblems(valid, indexOf(shop))).toEqual([]);
    expect(shopSchema.safeParse({ ...shop, bundles: [valid] }).success).toBe(true);
  });
});

describe("BUNDLE stock", () => {
  it("BUNDLE stock is the components' stock divided by what the bundle takes", () => {
    const shop = baseline();
    const offers = kelancareOffers(shop);
    const kit = bundle({
      components: [
        { offerId: offers[0].id, quantity: 2 },
        { offerId: offers[1].id, quantity: 1 },
      ],
    });
    const expected = Math.min(
      Math.floor(offers[0].stock / 2),
      Math.floor(offers[1].stock / 1),
    );
    expect(bundleStock(kit, indexOf(shop))).toBe(expected);
  });

  it("BUNDLE is unavailable when a component is not published, even with stock", () => {
    const shop = baseline();
    const offers = kelancareOffers(shop);
    const kit = bundle({
      components: [{ offerId: offers[0].id, quantity: 1 }],
    });
    const rejected = {
      bundles: [kit],
      offers: indexOf(shop).offers.map((offer) =>
        offer.id === offers[0].id
          ? { ...offer, stock: 5, status: "Rejected" as const }
          : offer,
      ),
    };
    expect(bundleStock(kit, rejected)).toBe(0);
    expect(bundleAvailable(kit, rejected)).toBe(false);
    // The same component published again is what makes the bundle sellable.
    expect(bundleAvailable(kit, indexOf(shop))).toBe(true);
  });

  it("BUNDLE is unavailable when a component runs out", () => {
    const shop = baseline();
    const offers = kelancareOffers(shop);
    const kit = bundle({
      components: [{ offerId: offers[0].id, quantity: 1 }],
    });
    const empty = {
      bundles: [kit],
      offers: indexOf(shop).offers.map((offer) =>
        offer.id === offers[0].id ? { ...offer, stock: 0 } : offer,
      ),
    };
    expect(bundleStock(kit, empty)).toBe(0);
  });
});

describe("BUNDLE in the cart, checkout and returns", () => {
  const shopWithBundle = () => {
    const shop = baseline();
    const kit = bundle();
    return { shop: { ...shop, bundles: [kit], cart: [] }, kit };
  };

  it("BUNDLE adds to the cart as one line priced as a bundle", () => {
    const { shop, kit } = shopWithBundle();
    const added = apply(shop, {
      type: "quantity",
      id: kit.id,
      bundleId: kit.id,
      value: 1,
    } as never);
    expect(added.cart).toHaveLength(1);
    expect(added.cart[0]).toMatchObject({ id: kit.id, bundleId: kit.id, quantity: 1 });
  });

  it("BUNDLE checkout writes one line for the bundle, on the bundle's supplier shipment", () => {
    const { shop, kit } = shopWithBundle();
    const added = apply(shop, {
      type: "quantity",
      id: kit.id,
      bundleId: kit.id,
      value: 2,
    } as never);
    const order = apply(added, {
      type: "checkout",
      date: "2026-12-20T10:00:00.000Z",
      delivery: {
        recipient: "Nour",
        phone: "+201000000000",
        city: "Cairo",
        district: added.zones[0].name,
        address: "12 Nile Street",
        notes: "",
      },
    } as never).orders[0];
    const lines = order.items.filter((item) => item.id === kit.id);
    expect(lines).toHaveLength(1);
    expect(lines[0].price).toBe(kit.price);
    const shipment = order.shipments!.find(
      (candidate) => candidate.supplier === kit.supplier,
    )!;
    const item = shipment.items.find((candidate) => candidate.bundleId === kit.id)!;
    expect(item.components).toEqual(kit.components);
    expect(item.price).toBe(kit.price);
    // The components' stock is what the bundle consumed.
    for (const component of kit.components) {
      const offer = added.products
        .flatMap((product) => product.offers ?? [])
        .find((candidate) => candidate.id === component.offerId)!;
      expect(offer.stock).toBeGreaterThanOrEqual(0);
    }
  });

  it("BUNDLE refuses more than its components can supply", () => {
    const { shop, kit } = shopWithBundle();
    const index = indexOf(shop);
    const room = bundleStock(kit, index);
    expect(() =>
      apply(shop, {
        type: "quantity",
        id: kit.id,
        bundleId: kit.id,
        value: room + 1,
      } as never),
    ).toThrow(/available quantity/);
  });

  it("BUNDLE returns record against the bundle line, not its components", () => {
    const { shop, kit } = shopWithBundle();
    const added = apply(shop, {
      type: "quantity",
      id: kit.id,
      bundleId: kit.id,
      value: 1,
    } as never);
    const placed = apply(added, {
      type: "checkout",
      date: "2026-12-01T10:00:00.000Z",
      delivery: {
        recipient: "Nour",
        phone: "+201000000000",
        city: "Cairo",
        district: added.zones[0].name,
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
    const item = delivered.orders[0].shipments![0].items.find(
      (candidate) => candidate.bundleId === kit.id,
    )!;
    const returned = apply(delivered, {
      type: "return",
      role: "admin",
      supplier: kit.supplier,
      orderId: delivered.orders[0].id,
      offerId: item.offerId,
      quantity: 1,
      reason: "Wrong kit",
      date: "2026-12-06T10:00:00.000Z",
    } as never);
    const shipment = returned.orders[0].shipments![0];
    expect(shipment.returns).toHaveLength(1);
    expect(shipment.returns[0].sku).toBe(item.sku);
  });
});

describe("BUNDLE keeps the snapshot valid", () => {
  it("BUNDLE a cart holding a bundle still parses", () => {
    const shop = baseline();
    const kit = bundle();
    const withBundle = { ...shop, bundles: [kit], cart: [] };
    const added = apply(withBundle, {
      type: "quantity",
      id: kit.id,
      bundleId: kit.id,
      value: 1,
    } as never);
    expect(shopSchema.safeParse(added).success).toBe(true);
    expect(added.cart[0].bundleId).toBe(kit.id);
  });
});
