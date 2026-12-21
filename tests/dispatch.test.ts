// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  DISPATCH_CUTOFF_HOUR,
  TRANSIT_DAYS,
  arrivalOn,
  arrivesTomorrow,
  beforeCutoff,
  cairoDay,
  cutoffAt,
  dispatchOn,
  minutesToCutoff,
} from "@shop/shared/domain/dispatch";
import { defaultSuppliers, type Supplier } from "@shop/shared/domain/suppliers";
import { seed } from "@shop/shared/data/seed";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";
import { offerId } from "@shop/shared/domain/offers";
import { ok } from "@shop/core/result/result";
import type { ShopRepository } from "@shop/shared/data/repo/shop_repository";
import { CatalogLocalDataSource } from "../apps/customer-web/src/features/catalog/data/data_source/local/catalog_local_data_source";

/**
 * DISPATCH: the cut-off, the day an order leaves, and the day it arrives.
 *
 * The store trades on Cairo time, so the cut-off is a Cairo wall-clock hour and not whatever the
 * machine running the browser believes. Everything here is read at a stated moment, which is what
 * makes "arrives tomorrow" testable at all: the same catalogue gives a different answer at 10:00
 * and at 20:00, and both answers are correct.
 */

const seller = (prepDays: number): Supplier => ({
  ...defaultSuppliers()[0]!,
  id: "dispatch-test",
  prepDays,
});

/** 10:00 in Cairo in December (UTC+2). */
const MORNING = "2026-12-21T08:00:00.000Z";
/** 14:30 in Cairo: half an hour before the courier is collected. */
const BEFORE_CUTOFF = "2026-12-21T12:30:00.000Z";
/** 15:30 in Cairo: the cut-off has passed. */
const AFTER_CUTOFF = "2026-12-21T13:30:00.000Z";

describe("DISPATCH the daily cut-off", () => {
  it("DISPATCH is a Cairo wall-clock hour, in winter and in summer", () => {
    expect(DISPATCH_CUTOFF_HOUR).toBe(15);
    expect(cairoDay(MORNING)).toBe("2026-12-21");
    // Winter: Cairo is UTC+2, so 13:00Z is 15:00 there.
    expect(cutoffAt(MORNING)).toBe(Date.parse("2026-12-21T13:00:00.000Z"));
    // Summer: Cairo is UTC+3, so the same wall-clock hour is 12:00Z.
    expect(cutoffAt("2026-07-01T08:00:00.000Z")).toBe(
      Date.parse("2026-07-01T12:00:00.000Z"),
    );
  });

  it("DISPATCH counts down to it and stops at zero", () => {
    expect(beforeCutoff(MORNING)).toBe(true);
    expect(minutesToCutoff(MORNING)).toBe(5 * 60);
    expect(minutesToCutoff(BEFORE_CUTOFF)).toBe(30);
    expect(beforeCutoff(AFTER_CUTOFF)).toBe(false);
    expect(minutesToCutoff(AFTER_CUTOFF)).toBe(0);
  });
});

describe("DISPATCH the day an order leaves and the day it arrives", () => {
  it("DISPATCH adds the seller's preparation days, and one more once the cut-off has passed", () => {
    expect(dispatchOn(MORNING, seller(0))).toBe(MORNING);
    expect(dispatchOn(MORNING, seller(2))).toBe("2026-12-23T08:00:00.000Z");
    // After the cut-off the same order cannot be picked today, so it starts a day later.
    expect(dispatchOn(AFTER_CUTOFF, seller(0))).toBe("2026-12-22T13:30:00.000Z");
    expect(dispatchOn(AFTER_CUTOFF, seller(2))).toBe("2026-12-24T13:30:00.000Z");
    expect(dispatchOn("not a date", seller(1))).toBeUndefined();
  });

  it("DISPATCH adds the store's one day on the road to the dispatch day", () => {
    expect(TRANSIT_DAYS).toBe(1);
    expect(arrivalOn(MORNING, seller(0))).toBe("2026-12-22T08:00:00.000Z");
    expect(arrivalOn(MORNING, seller(2))).toBe("2026-12-24T08:00:00.000Z");
  });

  it("DISPATCH promises tomorrow only for a seller that can still pick it today", () => {
    expect(arrivesTomorrow(MORNING, seller(0))).toBe(true);
    expect(arrivesTomorrow(MORNING, seller(1))).toBe(false);
    expect(arrivesTomorrow(AFTER_CUTOFF, seller(0))).toBe(false);
  });
});

/** Two listings: one seller picks today, the other takes two days. */
function catalogue(): Shop {
  const shop = seed();
  const sameDay: Supplier = { ...seller(0), id: "same-day-test", name: "Same Day" };
  const slow: Supplier = { ...seller(2), id: "slow-test", name: "Slow" };
  const offer = (productId: string, supplier: Supplier) => ({
    id: offerId(productId, supplier.id),
    productId,
    supplier: supplier.id,
    price: 1000,
    stock: 9,
    sku: "SD-" + productId,
    status: "Published" as const,
    version: 1,
  });
  shop.suppliers = [...defaultSuppliers(), sameDay, slow];
  shop.products = shop.products.map((product) =>
    product.id === "D101"
      ? { ...product, offers: [offer("D101", sameDay)] }
      : product.id === "D102"
        ? { ...product, offers: [offer("D102", slow)] }
        : product,
  );
  return shopSchema.parse(shop);
}

describe("DISPATCH the catalogue's 'get it tomorrow' facet", () => {
  const source = (shop: Shop) =>
    new CatalogLocalDataSource({ read: () => ok(shop) } as unknown as ShopRepository);
  const list = (now: string, nextDay = true) =>
    source(catalogue()).list({
      scope: "Shop all",
      search: "",
      sort: "Featured",
      filters: { nextDay },
      page: 0,
      pageSize: 50,
      now,
    });

  it("DISPATCH leaves only the listings a seller can still hand over today", () => {
    expect(list(MORNING).products.map((product) => product.id)).toEqual(["D101"]);
    // Without the filter both listings are there.
    expect(list(MORNING, false).products.length).toBeGreaterThan(1);
  });

  it("DISPATCH answers nothing once the courier has been collected", () => {
    expect(list(AFTER_CUTOFF).products).toEqual([]);
    // And the next morning it is open again.
    expect(list("2026-12-22T08:00:00.000Z").products.map((p) => p.id)).toEqual([
      "D101",
    ]);
  });

  it("DISPATCH counts the facet honestly, not just the page it shows", () => {
    const facets = source(catalogue()).facets({
      scope: "Shop all",
      search: "",
      sort: "Featured",
      filters: { nextDay: true },
      now: MORNING,
    });
    expect(facets.total).toBe(1);
  });
});
