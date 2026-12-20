// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { ok } from "@shop/core/result/result";
import { ProductsLocalDataSource } from "@shop/shared/features/products/data/data_source/local/products_local_data_source";
import { CatalogLocalDataSource } from "../apps/customer-web/src/features/catalog/data/data_source/local/catalog_local_data_source";
import type { Shop } from "@shop/shared/domain/shop";

/** A shop with 5,000 published products, the size the owner asked the demo to look like. */
function bigShop(): Shop {
  const base = migrate(seed()).shop;
  const template = base.products[0];
  const products = Array.from({ length: 5000 }, (_, index) => ({
    ...template,
    id: "P" + String(index + 1).padStart(5, "0"),
    name: "Product " + (index + 1),
    status: "Published" as const,
    offers: template.offers?.map((offer) => ({
      ...offer,
      id: `${"P"}${String(index + 1).padStart(5, "0")}@${offer.supplier}`,
      productId: "P" + String(index + 1).padStart(5, "0"),
    })),
  }));
  return { ...base, products };
}

const repository = (shop: Shop) => ({ read: () => ok(shop) }) as never;

describe("PAGING the local data source", () => {
  it("PAGING returns one page at a time and an honest total", () => {
    const source = new ProductsLocalDataSource(repository(bigShop()));
    const first = source.list({ role: "admin", owner: "all", status: "All", query: "", limit: 24 });
    expect(first.products).toHaveLength(24);
    expect(first.total).toBe(5000);
    const second = source.list({ role: "admin", owner: "all", status: "All", query: "", limit: 24, offset: 24 });
    expect(second.products).toHaveLength(24);
    // No overlap between pages.
    expect(second.products[0].id).not.toBe(first.products[0].id);
    const last = source.list({
      role: "admin",
      owner: "all",
      status: "All",
      query: "",
      limit: 24,
      offset: 4992,
    });
    expect(last.products).toHaveLength(8);
  });

  it("PAGING filters before it pages, so the total follows the filter", () => {
    const source = new ProductsLocalDataSource(repository(bigShop()));
    const filtered = source.list({
      role: "admin",
      owner: "all",
      status: "All",
      query: "Product 49",
      limit: 24,
    });
    // "Product 49" also matches 490-499, 1490-1499 and so on; the point is that the total is
    // the filtered count and only the first page is returned.
    expect(filtered.total).toBe(111);
    expect(filtered.products.length).toBe(24);
  });

  it("PAGING pages the storefront grid too", () => {
    const source = new CatalogLocalDataSource(repository(bigShop()));
    const first = source.list({ scope: "Shop all", search: "", sort: "Featured", page: 0 });
    expect(first.products).toHaveLength(24);
    expect(first.total).toBe(5000);
    const third = source.list({ scope: "Shop all", search: "", sort: "Featured", page: 2 });
    expect(third.products).toHaveLength(24);
    expect(third.products[0].id).not.toBe(first.products[0].id);
  });
});
