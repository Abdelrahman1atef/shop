// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { ok } from "@shop/core/result/result";
import type { Shop } from "@shop/shared/domain/shop";
import { CatalogLocalDataSource } from "../apps/customer-web/src/features/catalog/data/data_source/local/catalog_local_data_source";
import type { CatalogQuery } from "../apps/customer-web/src/features/catalog/data/model/responses/catalog_products";
import { defaultSort } from "../apps/customer-web/src/features/catalog/data/model/enums/collections";
import {
  filtersActive,
  noFilters,
  useCatalogStore,
} from "../apps/customer-web/src/features/catalog/state/catalog_store";

const shop = migrate(seed()).shop;
const published = shop.products.filter((p) => p.status === "Published");
const repository = (state: Shop) => ({ read: () => ok(state) }) as never;

function catalog(query: Partial<CatalogQuery>, state: Shop = shop) {
  return new CatalogLocalDataSource(repository(state)).list({
    scope: "Shop all",
    search: "",
    sort: "Featured",
    ...query,
  });
}

beforeEach(() => {
  useCatalogStore.setState({
    scope: "Home",
    search: "",
    sort: defaultSort,
    filters: noFilters,
    page: 0,
  });
});

describe("CATALOG-FILTERS sorting and filtering the storefront list", () => {
  it("CATALOG-FILTERS adds each filter as a constraint inside the scope", () => {
    const brand = "Medesy";
    const byBrand = catalog({ filters: { brand } });
    expect(byBrand.products.length).toBeGreaterThan(0);
    expect(byBrand.products.every((p) => p.brand === brand)).toBe(true);
    expect(byBrand.total).toBe(
      published.filter((p) => p.brand === brand).length,
    );

    // The same filter inside a category scope narrows further instead of replacing it.
    const inScope = catalog({ scope: "Instruments", filters: { brand } });
    expect(inScope.products.length).toBeGreaterThan(0);
    expect(
      inScope.products.every(
        (p) => p.brand === brand && p.category === "Instruments",
      ),
    ).toBe(true);
  });

  it("CATALOG-FILTERS narrows to a category without leaving the scope", () => {
    const filtered = catalog({ filters: { category: "Instruments" } });
    const scoped = catalog({ scope: "Instruments" });
    expect(filtered.products.map((p) => p.id).sort()).toEqual(
      scoped.products.map((p) => p.id).sort(),
    );
  });

  it("CATALOG-FILTERS reads the price range in cents on the price the scope shows", () => {
    const range = catalog({ filters: { minPrice: 100000, maxPrice: 200000 } });
    expect(range.products.length).toBeGreaterThan(0);
    expect(
      range.products.every((p) => p.price >= 100000 && p.price <= 200000),
    ).toBe(true);
    expect(range.total).toBe(range.products.length);

    // Packages shows the pack price, so the range follows that price.
    const packs = catalog({ scope: "Packages", filters: { minPrice: 200000 } });
    expect(packs.products.length).toBeGreaterThan(0);
    expect(packs.products.every((p) => (p.pack?.price ?? 0) >= 200000)).toBe(
      true,
    );
  });

  it("CATALOG-FILTERS keeps only what is in stock", () => {
    const soldOut = published[0].id;
    const state: Shop = {
      ...shop,
      products: shop.products.map((p) =>
        p.id === soldOut ? { ...p, stock: 0 } : p,
      ),
    };
    const inStock = catalog({ filters: { inStock: true } }, state);
    expect(inStock.products.some((p) => p.id === soldOut)).toBe(false);
    expect(inStock.total).toBe(published.length - 1);
    expect(inStock.products.every((p) => p.stock > 0)).toBe(true);
  });

  it("CATALOG-FILTERS reports the whole filtered total, not the page length", () => {
    const template = published[0];
    const state: Shop = {
      ...shop,
      products: Array.from({ length: 60 }, (_, index) => ({
        ...template,
        id: "P" + String(index + 1).padStart(3, "0"),
        name: "Product " + (index + 1),
      })),
    };
    const first = catalog({}, state);
    expect(first.products).toHaveLength(24);
    expect(first.total).toBe(60);

    const second = catalog({ page: 1 }, state);
    expect(second.products[0].id).not.toBe(first.products[0].id);
    expect(second.total).toBe(60);

    // A filter the whole shop matches still counts 60, and the page stays 24.
    const filtered = catalog({ filters: { brand: template.brand } }, state);
    expect(filtered.products).toHaveLength(24);
    expect(filtered.total).toBe(60);
  });

  it("CATALOG-FILTERS sorts by price both ways, by the date added and by units sold", () => {
    const low = catalog({ sort: "Price low to high" }).products.map(
      (p) => p.price,
    );
    expect(low).toEqual([...low].sort((a, b) => a - b));

    const high = catalog({ sort: "Price high to low" }).products.map(
      (p) => p.price,
    );
    expect(high).toEqual([...high].sort((a, b) => b - a));

    const newest = catalog({ sort: "Newest" }).products.map((p) =>
      Date.parse(p.addedAt ?? ""),
    );
    expect(newest).toEqual([...newest].sort((a, b) => b - a));

    const selling = catalog({ sort: "Best selling" }).products.map(
      (p) => p.sales,
    );
    expect(selling).toEqual([...selling].sort((a, b) => b - a));
  });

  it("CATALOG-FILTERS opens New arrivals on the newest shelf", () => {
    const arrivals = catalog({ scope: "New arrivals" });
    expect(arrivals.products).toHaveLength(8);
    const dates = arrivals.products.map((p) => Date.parse(p.addedAt ?? ""));
    expect(dates).toEqual([...dates].sort((a, b) => b - a));

    // Asking for another order still wins over the shelf's default.
    const priced = catalog({
      scope: "New arrivals",
      sort: "Price low to high",
    }).products.map((p) => p.price);
    expect(priced).toEqual([...priced].sort((a, b) => a - b));
  });
});

describe("CATALOG-FILTERS the catalog's own controls", () => {
  it("CATALOG-FILTERS sends every result-changing control back to the first page", () => {
    const store = useCatalogStore;
    store.setState({ page: 3 });
    store.getState().setFilter("brand", "3M");
    expect(store.getState().page).toBe(0);

    store.setState({ page: 2 });
    store.getState().setSort("Newest");
    expect(store.getState().page).toBe(0);

    store.setState({ page: 2 });
    store.getState().clearFilters();
    expect(store.getState().page).toBe(0);

    store.setState({ page: 2 });
    store.getState().setScope("Instruments");
    expect(store.getState().page).toBe(0);
    expect(filtersActive(store.getState().filters)).toBe(false);

    store.setState({ page: 2 });
    store.getState().setSearch("endo");
    expect(store.getState().page).toBe(0);

    // Paging itself keeps the page it was given.
    store.getState().setPage(4);
    expect(store.getState().page).toBe(4);
  });

  it("CATALOG-FILTERS knows when a filter is narrowing the list", () => {
    expect(filtersActive(noFilters)).toBe(false);
    expect(filtersActive({ ...noFilters, category: "Instruments" })).toBe(true);
    expect(filtersActive({ ...noFilters, brand: "3M" })).toBe(true);
    expect(filtersActive({ ...noFilters, minPrice: 0 })).toBe(true);
    expect(filtersActive({ ...noFilters, maxPrice: 0 })).toBe(true);
    expect(filtersActive({ ...noFilters, inStock: true })).toBe(true);
  });
});
