// @vitest-environment node
import { describe, expect, it } from "vitest";
import { demoShop, DEMO_SEED, DEMO_SELLERS } from "@shop/shared/data/demo/index";
import { demoStats } from "@shop/shared/data/demo/index";
import { migrate } from "@shop/shared/data/migration/migrate";
import { categories, shopSchema } from "@shop/shared/domain/shop";
import { offerId } from "@shop/shared/domain/offers";
import { builtInSupplierIds } from "@shop/shared/domain/suppliers";
import { ok } from "@shop/core/result/result";
import type { ShopRepository } from "@shop/shared/data/repo/shop_repository";
import { CatalogLocalDataSource } from "../apps/customer-web/src/features/catalog/data/data_source/local/catalog_local_data_source";
import { ProductsLocalDataSource } from "@shop/shared/features/products/data/data_source/local/products_local_data_source";
import { demoSellers } from "@shop/shared/data/demo/suppliers";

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
    const shop = demoShop();
    for (const category of categories) {
      expect(shop.products.some((product) => product.category === category)).toBe(true);
    }
    for (const supplier of shop.suppliers?.map((row) => row.id) ?? []) {
      expect(
        shop.products.some((product) =>
          (product.offers ?? []).some((offer) => offer.supplier === supplier),
        ),
      ).toBe(true);
    }
    expect(shop.suppliers?.length).toBe(DEMO_SELLERS);
    expect(shop.suppliers?.slice(0, 4).map((supplier) => supplier.id)).toEqual([
      ...builtInSupplierIds,
    ]);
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
        expect(shop.suppliers?.map((row) => row.id)).toContain(shipment.supplier);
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
  it("DEMO names every supplier in the registry and keeps the built-in four as they are", () => {
    const sellers = demoSellers(DEMO_SELLERS);
    expect(sellers.length).toBe(100);
    expect(sellers.slice(0, 4).map((seller) => seller.id)).toEqual([...builtInSupplierIds]);
    expect(new Set(sellers.map((seller) => seller.id)).size).toBe(100);
    expect(new Set(sellers.map((seller) => seller.name)).size).toBe(100);
    for (const seller of sellers) {
      expect(seller.name.length).toBeGreaterThan(2);
      expect(seller.ar.length).toBeGreaterThan(2);
      expect(seller.initials.length).toBe(2);
      expect(seller.prepDays).toBeGreaterThanOrEqual(1);
      expect(seller.returnWindowDays).toBeGreaterThan(0);
      expect(seller.rating).toBeGreaterThanOrEqual(4);
    }
    expect(JSON.stringify(demoSellers(DEMO_SELLERS))).toBe(JSON.stringify(sellers));
  });
});

describe("DEMO with paging", () => {
  const repository = (shop: ReturnType<typeof demoShop>) =>
    ({ read: () => ok(shop) }) as unknown as ShopRepository;

  it("DEMO pages the storefront without repeating or losing a product", () => {
    const shop = demoShop({ products: 600 });
    const source = new CatalogLocalDataSource(repository(shop));
    const pageSize = 24;
    const first = source.list({ scope: "Shop all", search: "", sort: "Featured", page: 0, pageSize });
    expect(first.products.length).toBe(pageSize);
    const published = shop.products.filter((product) => product.status === "Published").length;
    expect(first.total).toBe(published);
    const pages = Math.ceil(published / pageSize);
    const seen = new Set<string>();
    for (let page = 0; page < pages; page += 1) {
      const result = source.list({ scope: "Shop all", search: "", sort: "Featured", page, pageSize });
      expect(result.total).toBe(published);
      for (const product of result.products) {
        expect(seen.has(product.id)).toBe(false);
        seen.add(product.id);
      }
    }
    expect(seen.size).toBe(published);
    const last = source.list({ scope: "Shop all", search: "", sort: "Featured", page: pages, pageSize });
    expect(last.products).toEqual([]);
    expect(last.total).toBe(published);
  });

  it("DEMO pages a category and the admin product list", () => {
    const shop = demoShop({ products: 600 });
    const catalog = new CatalogLocalDataSource(repository(shop));
    const category = catalog.list({ scope: "Disposables", search: "", sort: "Price low to high", page: 1, pageSize: 10 });
    expect(category.products.length).toBe(10);
    const prices = category.products.map((product) => product.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);

    const admin = new ProductsLocalDataSource(repository(shop));
    const all = admin.list({ role: "admin", owner: "all", status: "All", query: "" });
    expect(all.total).toBe(shop.products.length);
    const offset = admin.list({ role: "admin", owner: "all", status: "All", query: "", limit: 5, offset: 100 });
    expect(offset.products.length).toBe(5);
    expect(offset.products.map((product) => product.id)).toEqual(
      shop.products.slice(100, 105).map((product) => product.id),
    );
  });
});
