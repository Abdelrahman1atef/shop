// @vitest-environment node
import { describe, expect, it } from "vitest";
import { demoShop, DEMO_SEED } from "@shop/shared/data/demo/index";
import { demoStats } from "@shop/shared/data/demo/index";
import { migrate } from "@shop/shared/data/migration/migrate";
import { categories, shopSchema } from "@shop/shared/domain/shop";
import { offerId } from "@shop/shared/domain/offers";
import { defaultSuppliers, supplierIds } from "@shop/shared/domain/suppliers";
import { demoSellerRoster } from "@shop/shared/data/demo/suppliers";

const small = () => demoShop({ products: 400 });

describe("DEMO dataset", () => {
  it("DEMO is deterministic: the same seed is the same marketplace", () => {
    expect(JSON.stringify(demoShop({ products: 300 }))).toBe(
      JSON.stringify(demoShop({ products: 300 })),
    );
    expect(JSON.stringify(demoShop({ products: 300, seed: 7 }))).not.toBe(
      JSON.stringify(demoShop({ products: 300 })),
    );
    expect(DEMO_SEED).toBe(20261218);
  });

  it("DEMO is data the model accepts, and the migration leaves it alone", () => {
    const shop = small();
    expect(shopSchema.parse(shop)).toEqual(shop);
    const { shop: migrated, report } = migrate(shop);
    expect(migrated.products.length).toBe(shop.products.length);
    expect(migrated.products).toEqual(shop.products);
    // The only conflicts a fresh store can carry are the preview's own duplicate mapping,
    // which the migration reports whether or not preview data is present.
    expect(report.conflicts.every((conflict) => conflict.kind === "duplicate-mapping")).toBe(true);
  });

  it("DEMO fills every category and uses every supplier", () => {
    const shop = small();
    for (const category of categories) {
      expect(shop.products.some((product) => product.category === category)).toBe(true);
    }
    for (const supplier of supplierIds) {
      expect(
        shop.products.some((product) =>
          (product.offers ?? []).some((offer) => offer.supplier === supplier),
        ),
      ).toBe(true);
    }
    expect(shop.suppliers?.map((supplier) => supplier.id)).toEqual([...supplierIds]);
  });

  it("DEMO keeps every offer keyed by productId@supplier and in step with its product", () => {
    const shop = small();
    const seen = new Set<string>();
    for (const product of shop.products) {
      const offers = product.offers ?? [];
      expect(offers.length).toBeGreaterThan(0);
      for (const offer of offers) {
        expect(offer.id).toBe(offerId(product.id, offer.supplier));
        expect(offer.productId).toBe(product.id);
        expect(seen.has(offer.id)).toBe(false);
        seen.add(offer.id);
        expect(offer.price).toBeGreaterThan(0);
        expect(offer.sku.length).toBeGreaterThan(0);
      }
      const lead = offers[0];
      expect(product.price).toBe(lead.price);
      expect(product.stock).toBe(lead.stock);
      expect(product.status).toBe(lead.status);
      expect(product.owner).toBe(lead.supplier === "kelancare-supply" ? "admin" : "supplier");
    }
  });

  it("DEMO spreads the catalogue instead of filling it uniformly", () => {
    const stats = demoStats({ products: 1000 });
    expect(stats.products).toBe(1000);
    expect(stats.published).toBeGreaterThan(stats.products * 0.7);
    expect(stats.published).toBeLessThan(stats.products);
    expect(stats.outOfStock).toBeGreaterThan(0);
    expect(stats.onOffer).toBeGreaterThan(0);
    expect(stats.withPack).toBeGreaterThan(0);
    expect(stats.multiSupplier).toBeGreaterThan(0);
    for (const count of Object.values(stats.categories)) expect(count).toBeGreaterThan(0);
    for (const count of Object.values(stats.offersBySupplier)) expect(count).toBeGreaterThan(0);
  });

  it("DEMO seeds orders with per-supplier shipments and a cart that resolves", () => {
    const shop = small();
    expect(shop.orders.length).toBeGreaterThan(10);
    const multi = shop.orders.filter((order) => (order.shipments?.length ?? 0) > 1);
    expect(multi.length).toBeGreaterThan(0);
    for (const order of shop.orders) {
      expect(order.shipments?.length).toBeGreaterThan(0);
      const items = (order.shipments ?? []).flatMap((shipment) => shipment.items);
      expect(items.length).toBe(order.items.length);
      for (const shipment of order.shipments ?? []) {
        expect(supplierIds).toContain(shipment.supplier);
        for (const item of shipment.items) expect(item.supplier).toBe(shipment.supplier);
      }
    }
    expect(shop.cart.length).toBeGreaterThan(0);
    for (const line of shop.cart) {
      const product = shop.products.find((candidate) => candidate.id === line.id);
      expect(product).toBeDefined();
      expect(product?.stock).toBeGreaterThan(0);
      expect(line.offerId).toBeDefined();
    }
  });

  it("DEMO builds the full five thousand in a fraction of a second", () => {
    const started = performance.now();
    const shop = demoShop();
    const elapsed = performance.now() - started;
    expect(shop.products.length).toBe(5000);
    expect(elapsed).toBeLessThan(3000);
  });
});

describe("DEMO supplier roster", () => {
  it("DEMO names the suppliers the registry carries and keeps the core four as they are", () => {
    const ids = [
      "kelancare-supply",
      "nile-supply",
      "cairo-dental",
      "delta-dental",
      ...Array.from({ length: 96 }, (_, index) => `seller-${index + 1}`),
    ];
    const roster = demoSellerRoster(ids);
    expect(roster.map((seller) => seller.id)).toEqual(ids);
    const core = new Map<string, (typeof roster)[number]>(
      defaultSuppliers().map((supplier) => [String(supplier.id), supplier]),
    );
    for (const seller of roster) {
      const known = core.get(seller.id);
      if (known) expect(seller).toEqual(known);
      expect(seller.name.length).toBeGreaterThan(2);
      expect(seller.ar.length).toBeGreaterThan(2);
      expect(seller.initials.length).toBe(2);
      expect(seller.prepDays).toBeGreaterThanOrEqual(1);
      expect(seller.returnWindowDays).toBeGreaterThan(0);
    }
    expect(new Set(roster.map((seller) => seller.name)).size).toBe(ids.length);
    expect(JSON.stringify(demoSellerRoster(ids))).toBe(JSON.stringify(roster));
  });
});
