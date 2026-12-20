// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { ok } from "@shop/core/result/result";
import type { Product, Shop } from "@shop/shared/domain/shop";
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

/** The price the card prints, which is the pack price wherever a product has a pack. */
const shown = (p: Product) => p.pack?.price ?? p.price;
const ids = (result: { products: Product[] }) =>
  result.products.map((p) => p.id);

/**
 * Three products whose source order is neither the price order, the date order nor the sales
 * order, so a sort that does nothing cannot pass.
 */
const mixed: Shop = {
  ...shop,
  products: [
    {
      ...published[0],
      id: "T1",
      name: "T1",
      price: 30000,
      pack: undefined,
      original: undefined,
      sales: 5,
      stock: 10,
      addedAt: "2026-01-02T00:00:00.000Z",
    },
    {
      ...published[0],
      id: "T2",
      name: "T2",
      price: 10000,
      pack: undefined,
      original: undefined,
      sales: 50,
      stock: 10,
      addedAt: "2026-01-03T00:00:00.000Z",
    },
    {
      ...published[0],
      id: "T3",
      name: "T3",
      price: 20000,
      pack: undefined,
      original: undefined,
      sales: 25,
      stock: 10,
      addedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
};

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
    expect(ids(filtered).sort()).toEqual(ids(scoped).sort());
  });

  it("CATALOG-FILTERS filters on the price the card prints, pack price included", () => {
    const range = catalog({ filters: { minPrice: 100000, maxPrice: 200000 } });
    expect(range.products.length).toBeGreaterThan(0);
    expect(
      range.products.every((p) => shown(p) >= 100000 && shown(p) <= 200000),
    ).toBe(true);
    expect(range.total).toBe(range.products.length);

    // A pack card shows the pack price, so the range follows that price, not the single unit.
    const pack = published.find((p) => p.pack)!;
    const packPrice = pack.pack!.price;
    expect(packPrice).toBeGreaterThan(pack.price);
    expect(
      ids(catalog({ filters: { maxPrice: packPrice - 1 } })),
    ).not.toContain(pack.id);
    expect(ids(catalog({ filters: { maxPrice: packPrice } }))).toContain(
      pack.id,
    );
    expect(ids(catalog({ filters: { minPrice: packPrice } }))).toContain(
      pack.id,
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
    expect(ids(inStock)).not.toContain(soldOut);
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

  it("CATALOG-FILTERS orders by price, by the date added and by units sold", () => {
    // The fixture's own order is T1, T2, T3; none of these orders is that one.
    expect(ids(catalog({ sort: "Price low to high" }, mixed))).toEqual([
      "T2",
      "T3",
      "T1",
    ]);
    expect(ids(catalog({ sort: "Price high to low" }, mixed))).toEqual([
      "T1",
      "T3",
      "T2",
    ]);
    expect(ids(catalog({ sort: "Newest" }, mixed))).toEqual(["T2", "T1", "T3"]);
    expect(ids(catalog({ sort: "Best selling" }, mixed))).toEqual([
      "T2",
      "T3",
      "T1",
    ]);
  });

  it("CATALOG-FILTERS orders the seed's own list by the price each card shows", () => {
    const low = catalog({ sort: "Price low to high" }).products;
    expect(low.map(shown)).toEqual([...low.map(shown)].sort((a, b) => a - b));
    const high = catalog({ sort: "Price high to low" }).products;
    expect(high.map(shown)).toEqual([...high.map(shown)].sort((a, b) => b - a));
  });

  it("CATALOG-FILTERS opens New arrivals on the newest shelf", () => {
    const arrivals = catalog({ scope: "New arrivals" }, mixed);
    expect(ids(arrivals)).toEqual(["T2", "T1", "T3"]);

    // Asking for another order still wins over the shelf's default.
    expect(
      ids(catalog({ scope: "New arrivals", sort: "Price low to high" }, mixed)),
    ).toEqual(["T2", "T3", "T1"]);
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
