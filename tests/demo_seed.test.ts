// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  demoCatalogue,
  demoCapacity,
  demoShop,
  DEMO_SEED,
  DEMO_SELLERS,
} from "@shop/shared/data/demo/index";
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
      expect(seller.prepDays).toBeGreaterThanOrEqual(0);
      expect(seller.returnWindowDays).toBeGreaterThan(0);
      expect(seller.rating).toBeGreaterThanOrEqual(4);
    }
    expect(JSON.stringify(demoSellers(DEMO_SELLERS))).toBe(JSON.stringify(sellers));
  });

  it("DEMO includes distributors that dispatch the same day", () => {
    // The countdown and the catalogue's "arrives tomorrow" filter are about the sellers that
    // pick an order the day it is placed; without one of them both surfaces would be empty.
    const sellers = demoSellers(DEMO_SELLERS);
    expect(sellers.filter((seller) => seller.prepDays === 0).length).toBeGreaterThan(0);
    expect(sellers.filter((seller) => seller.prepDays > 0).length).toBeGreaterThan(0);
  });
});

describe("DEMO with paging", () => {
  const repository = (shop: ReturnType<typeof demoShop>) =>
    ({ read: () => ok(shop) }) as unknown as ShopRepository;

  const walk = (
    source: CatalogLocalDataSource,
    scope: string,
    sort: "Featured" | "Price low to high" | "Price high to low",
    pageSize = 24,
  ) => {
    const first = source.list({ scope: scope as never, search: "", sort, page: 0, pageSize });
    const pages = Math.ceil(first.total / pageSize);
    const seen = new Set<string>();
    for (let page = 0; page < pages; page += 1) {
      const result = source.list({ scope: scope as never, search: "", sort, page, pageSize });
      expect(result.total).toBe(first.total);
      expect(result.products.length).toBe(
        Math.max(0, Math.min(pageSize, first.total - page * pageSize)),
      );
      for (const product of result.products) {
        expect(seen.has(product.id)).toBe(false);
        seen.add(product.id);
      }
    }
    expect(seen.size).toBe(first.total);
    const past = source.list({ scope: scope as never, search: "", sort, page: pages, pageSize });
    expect(past.products).toEqual([]);
    return seen.size;
  };

  it("DEMO pages every page of every sort at the shipped size", () => {
    const shop = demoShop();
    const source = new CatalogLocalDataSource(repository(shop));
    const published = shop.products.filter((product) => product.status === "Published").length;
    for (const sort of ["Featured", "Price low to high", "Price high to low"] as const) {
      expect(walk(source, "Shop all", sort)).toBe(published);
    }
  });

  it("DEMO pages every category in every sort", () => {
    const shop = demoShop();
    const source = new CatalogLocalDataSource(repository(shop));
    for (const category of categories) {
      const expected = shop.products.filter(
        (product) => product.status === "Published" && product.category === category,
      ).length;
      for (const sort of ["Featured", "Price low to high", "Price high to low"] as const) {
        expect(walk(source, category, sort)).toBe(expected);
      }
    }
  });

  it("DEMO pages the admin list by offset", () => {
    const shop = demoShop({ products: 600 });
    const admin = new ProductsLocalDataSource(repository(shop));
    const all = admin.list({ role: "admin", owner: "all", status: "All", query: "" });
    expect(all.total).toBe(shop.products.length);
    const offset = admin.list({ role: "admin", owner: "all", status: "All", query: "", limit: 5, offset: 100 });
    expect(offset.products.map((product) => product.id)).toEqual(
      shop.products.slice(100, 105).map((product) => product.id),
    );
  });
});

describe("DEMO catalogue quality", () => {
  it("DEMO has no duplicate listings and no cloned commercial numbers", () => {
    const shop = demoShop();
    const names = shop.products.map((product) => product.name);
    expect(new Set(names).size).toBe(names.length);
    const twins = new Map<string, number>();
    for (const product of shop.products) {
      const key = [product.name, product.price, product.offers?.[0]?.supplier].join("|");
      twins.set(key, (twins.get(key) ?? 0) + 1);
    }
    expect([...twins.values()].filter((count) => count > 1).length).toBe(0);
    const best = [...shop.products].sort((a, b) => b.sales - a.sales).slice(0, 8);
    expect(new Set(best.map((product) => product.name)).size).toBe(8);
    expect(new Set(best.map((product) => product.sales)).size).toBe(8);
  });

  it("DEMO only names a pack where the product is actually packed", () => {
    const shop = demoShop();
    for (const product of shop.products) {
      if (/Pack of/.test(product.name)) {
        expect(product.pack).toBeDefined();
        const size = Number(/Pack of (\d+)/.exec(product.name)?.[1]);
        expect(product.pack?.size).toBe(size);
        // Equipment is never packed; a spray or a set of files can be.
        expect(product.category).not.toBe("Equipment");
        // The pack price is the unit price times the pack size, less the pack discount.
        expect(product.pack!.price).toBeGreaterThan(product.price * size * 0.8);
        expect(product.pack!.price).toBeLessThan(product.price * size);
      }
    }
  });

  it("DEMO prices a pack of the size it says it is", () => {
    const shop = demoShop();
    for (const product of shop.products) {
      const offer = product.offers?.[0];
      if (!product.pack || !offer) continue;
      expect(offer.packSize).toBe(product.pack.size);
    }
  });

  it("DEMO seeds the cart from a published lead offer", () => {
    const shop = demoShop();
    for (const line of shop.cart) {
      const product = shop.products.find((candidate) => candidate.id === line.id)!;
      expect(product.offers?.[0]?.id).toBe(line.offerId);
      expect(product.offers?.[0]?.status).toBe("Published");
      expect(product.offers?.[0]?.stock).toBeGreaterThan(0);
    }
  });

  it("DEMO gives every order one delivery identity that matches its clinic", () => {
    const shop = demoShop({ products: 800 });
    const clinics = new Map<string, { label?: string; city: string; district: string; address: string }>();
    for (const order of shop.orders) {
      const delivery = order.delivery!;
      expect(delivery.id).toMatch(/^clinic-\d+$/);
      const seen = clinics.get(delivery.id!);
      if (seen) {
        // The same delivery id always names the same clinic, city, district and address.
        expect(delivery.label).toBe(seen.label);
        expect(delivery.city).toBe(seen.city);
        expect(delivery.district).toBe(seen.district);
        expect(delivery.address).toBe(seen.address);
      } else {
        clinics.set(delivery.id!, {
          label: delivery.label,
          city: delivery.city,
          district: delivery.district,
          address: delivery.address,
        });
      }
    }
    expect(clinics.size).toBeGreaterThan(1);
  });

  it("DEMO names the shopper's list in Arabic, because the storefront opens in Arabic", () => {
    // The list is the shopper's own copy, so nothing formats it: whatever the seed writes is
    // what an Arabic screen shows. "Monthly clinic restock" in English was the leak.
    const ARABIC = /[\u0600-\u06FF]/;
    const LATIN = /[A-Za-z]/;
    const shop = small();
    expect(shop.lists.length).toBeGreaterThan(0);
    for (const list of shop.lists) {
      expect(list.name).toMatch(ARABIC);
      expect(list.name).not.toMatch(LATIN);
    }
  });

  it("DEMO has one unique listing for every SKU the blueprint can supply", () => {
    const catalogue = demoCatalogue();
    const names = catalogue.map((row) => row.name);
    expect(new Set(names).size).toBe(names.length);
    const capacity = demoCapacity();
    const total = Object.values(capacity).reduce((sum, count) => sum + count, 0);
    expect(total).toBe(catalogue.length);
    for (const category of categories) expect(capacity[category]).toBeGreaterThan(0);
    // A size the blueprint cannot fill fails loudly instead of duplicating.
    expect(() => demoShop({ products: total + 1 })).toThrow(/can hold/);
    expect(() => demoShop({ products: 5, suppliers: 500 })).toThrow(/can name/);
  });
});
