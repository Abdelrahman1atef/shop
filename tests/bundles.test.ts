// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { shopSchema } from "@shop/shared/domain/shop";
import {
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
