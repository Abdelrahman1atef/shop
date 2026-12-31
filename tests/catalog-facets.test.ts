// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { ok } from "@shop/core/result/result";
import type { Shop } from "@shop/shared/domain/shop";
import { optionsFor } from "@shop/shared/domain/options";
import { CatalogLocalDataSource } from "../apps/customer-web/src/features/catalog/data/data_source/local/catalog_local_data_source";
import type { CatalogQuery } from "../apps/customer-web/src/features/catalog/data/model/responses/catalog_products";

/**
 * CATALOG-FACETS: the filter panel offers what the catalogue holds.
 *
 * The size, pack and seller facets are read from the products themselves - a listing's own size
 * groups, the packs it is sold in, the suppliers that can actually sell it - so a value with no
 * products behind it can never be offered. Each count is taken with that facet's own constraint
 * lifted, the way the brand facet already counts, so choosing a size does not hide the other
 * sizes that are still reachable.
 */

const shop = migrate(seed()).shop;
const source = (state: Shop = shop) =>
  new CatalogLocalDataSource({ read: () => ok(state) } as never);
const base: CatalogQuery = { scope: "Shop all", search: "", sort: "Featured" };

const sellersOf = (product: Shop["products"][number]) => [
  ...new Set(
    (product.offers ?? [])
      .filter((offer) => offer.status === "Published")
      .map((offer) => offer.supplier),
  ),
];

describe("CATALOG-FACETS", () => {
  it("offers only values the catalogue holds, and counts them", () => {
    const facets = source().facets(base);
    expect(facets.sizes.length).toBeGreaterThan(0);
    expect(facets.packs.length).toBeGreaterThan(0);
    expect(facets.sellers.length).toBeGreaterThan(0);
    // A value is offered because the scope holds it, and with no filter applied every one of them
    // has something behind it.
    for (const facet of [...facets.sizes, ...facets.packs, ...facets.sellers]) {
      expect(facet.count).toBeGreaterThan(0);
    }
    // The sellers are the suppliers with a published offer, not a list written by hand.
    const published = shop.products.filter((p) => p.status === "Published");
    const expected = [
      ...new Set(published.flatMap((product) => sellersOf(product))),
    ].sort();
    expect(facets.sellers.map((facet) => facet.value).sort()).toEqual(expected);
    // Every pack size offered is a pack size some listing in scope is sold in.
    const packs = new Set(
      published
        .filter((product) => product.pack)
        .map((product) => String(product.pack!.size)),
    );
    expect(facets.packs.map((facet) => facet.value).sort()).toEqual(
      [...packs].sort(),
    );
  });

  it("keeps a value the current filters empty, counted zero rather than dropped", () => {
    const data = source();
    const facets = data.facets({ ...base, filters: { size: "Glove size=L" } });
    const empty = [...facets.categories, ...facets.brands, ...facets.sizes].filter(
      (facet) => facet.count === 0,
    );
    // The panel still offers them, so it says the value exists without pretending it is reachable.
    expect(empty.length).toBeGreaterThan(0);
    // And the vocabulary is the whole scope, not the filtered remainder.
    const unfiltered = data.facets(base);
    expect(facets.brands.length).toBe(unfiltered.brands.length);
    expect(facets.sizes.length).toBe(unfiltered.sizes.length);
  });


  it("lists the values with products first, then the dimmed ones, alphabetical inside each part", () => {
    const data = source();
    const facets = data.facets({ ...base, filters: { size: "Glove size=L" } });
    for (const list of [facets.categories, facets.brands, facets.sellers]) {
      const live = list.filter((facet) => facet.count > 0);
      const empty = list.filter((facet) => facet.count === 0);
      // Availability is the first key and nothing else moves a row: every live value comes before
      // every empty one, and each part is alphabetical.
      expect(list.slice(0, live.length)).toEqual(live);
      const name = (facet: { value: string }) => facet.value;
      expect(live.map(name)).toEqual([...live.map(name)].sort());
      expect(empty.map(name)).toEqual([...empty.map(name)].sort());
    }
    // The same rule inside one size group, by the value it prints.
    const groups = new Map<string, typeof facets.sizes>();
    for (const facet of facets.sizes) {
      groups.set(facet.group, [...(groups.get(facet.group) ?? []), facet]);
    }
    for (const values of groups.values()) {
      const live = values.filter((facet) => facet.count > 0);
      expect(values.slice(0, live.length)).toEqual(live);
      expect(live.map((facet) => facet.label)).toEqual(
        [...live.map((facet) => facet.label)].sort(),
      );
    }
  });

  it("groups the size values by the option group they came from", () => {
    const facets = source().facets(base);
    // Every value names its group and prints its own label, so the panel can head each group.
    for (const facet of facets.sizes) {
      expect(facet.group.length).toBeGreaterThan(0);
      expect(facet.value).toBe(`${facet.group}=${facet.label}`);
    }
    const groups = new Set(facets.sizes.map((facet) => facet.group));
    expect(groups.size).toBeGreaterThan(1);
    // The groups are the catalogue's own size-ish groups, not a list written in the panel.
    const expected = new Set(
      shop.products
        .filter((product) => product.status === "Published")
        .flatMap((product) =>
          optionsFor(product)
            .filter((group) => /size/i.test(group.name))
            .map((group) => group.name),
        ),
    );
    expect([...groups].sort()).toEqual([...expected].sort());
  });

  it("counts a facet with its own constraint lifted", () => {
    const data = source();
    const unfiltered = data.facets(base);
    const seller = unfiltered.sellers[0];
    const narrowed = data.facets({ ...base, filters: { seller: seller.value } });
    // The chosen seller's own count is what it was before the filter: the panel keeps telling the
    // truth about the option that is already applied.
    expect(
      narrowed.sellers.find((facet) => facet.value === seller.value)?.count,
    ).toBe(seller.count);
    // And the other sellers are still offered, with the counts that choice would leave.
    expect(narrowed.sellers.length).toBeGreaterThan(1);
    expect(narrowed.total).toBe(seller.count);
  });

  it("narrows the grid by size, by pack and by seller", () => {
    const data = source();
    const facets = data.facets(base);

    const chosen = facets.sizes[0];
    const bySize = data.list({ ...base, filters: { size: chosen.value } });
    expect(bySize.total).toBeGreaterThan(0);
    expect(bySize.products).toHaveLength(bySize.total);
    // A listing matches when that same group carries that value.
    for (const product of bySize.products) {
      expect(
        optionsFor(product).some(
          (group) =>
            group.name === chosen.group && group.values.includes(chosen.label),
        ),
      ).toBe(true);
    }

    const packSize = Number(facets.packs[0].value);
    const byPack = data.list({ ...base, filters: { packSize } });
    expect(byPack.total).toBeGreaterThan(0);
    for (const product of byPack.products) expect(product.pack?.size).toBe(packSize);

    const seller = facets.sellers[0].value;
    const bySeller = data.list({ ...base, filters: { seller } });
    expect(bySeller.total).toBeGreaterThan(0);
    for (const product of bySeller.products) {
      expect(sellersOf(product)).toContain(seller);
    }
  });
});
