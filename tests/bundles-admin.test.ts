// @vitest-environment node
import { describe, expect, it } from "vitest";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
import { migrate } from "@shop/shared/data/migration/migrate";
import { seed } from "@shop/shared/data/seed";
import { supplierForOwner } from "@shop/shared/data/migration/mappings";
import { offerId } from "@shop/shared/domain/offers";
import type { Bundle } from "@shop/shared/domain/bundles";
import type { Shop } from "@shop/shared/domain/shop";

/**
 * BUNDLES-ADMIN: a bundle is authored, changed and removed from the store, by the supplier that
 * owns it or by the admin, and every save is validated against the offers that actually exist.
 */

const shop = () => migrate(seed()).shop;

function draft(store: Shop, id = "KIT-9"): Bundle {
  const first = store.products.find((row) => row.id === "D101")!;
  const second = store.products.find((row) => row.id === "D103")!;
  const supplier = supplierForOwner[first.owner];
  return {
    id,
    version: 0,
    name: "Starter set",
    ar: "طقم البداية",
    supplier,
    price: 200000,
    image: 1,
    status: "Published",
    components: [
      { offerId: offerId(first.id, supplier), quantity: 1 },
      { offerId: offerId(second.id, supplier), quantity: 2 },
    ],
    year: 1,
  };
}

describe("BUNDLES-ADMIN authoring", () => {
  it("BUNDLES-ADMIN creates a bundle, then changes it on the version it was read at", () => {
    const store = shop();
    const created = apply(store, { type: "bundle", role: "admin", bundle: draft(store) });
    const saved = created.bundles!.find((row) => row.id === "KIT-9")!;
    expect(saved.version).toBe(1);
    expect(saved.components).toHaveLength(2);
    const renamed = apply(created, {
      type: "bundle",
      role: "admin",
      bundle: { ...saved, name: "Starter set XL" },
    });
    const after = renamed.bundles!.find((row) => row.id === "KIT-9")!;
    expect(after.name).toBe("Starter set XL");
    expect(after.version).toBe(2);
    // A save on a stale version is refused rather than overwriting a newer edit.
    expect(() =>
      apply(created, {
        type: "bundle",
        role: "admin",
        // The version this editor read before the rename above: one behind the stored bundle.
        bundle: { ...saved, version: 0, name: "Stale" },
      }),
    ).toThrow(ShopError);
  });

  it("BUNDLES-ADMIN removes a bundle the admin owns the right to remove", () => {
    const store = shop();
    const created = apply(store, { type: "bundle", role: "admin", bundle: draft(store) });
    const saved = created.bundles!.find((row) => row.id === "KIT-9")!;
    const removed = apply(created, {
      type: "bundle",
      role: "admin",
      bundle: saved,
      remove: true,
    });
    expect(removed.bundles!.some((row) => row.id === "KIT-9")).toBe(false);
  });

  it("BUNDLES-ADMIN lets a supplier write its own bundle and blocks another supplier's", () => {
    const store = shop();
    const mine = draft(store);
    const created = apply(store, { type: "bundle", role: "admin", bundle: mine });
    const saved = created.bundles!.find((row) => row.id === "KIT-9")!;
    // The owning supplier can save it.
    const own = apply(created, {
      type: "bundle",
      role: "supplier",
      supplier: saved.supplier,
      bundle: { ...saved, price: 190000 },
    });
    expect(own.bundles!.find((row) => row.id === "KIT-9")!.price).toBe(190000);
    // Any other supplier cannot, on save or on remove.
    expect(() =>
      apply(created, {
        type: "bundle",
        role: "supplier",
        supplier: "delta-dental",
        bundle: saved,
      }),
    ).toThrow(ShopError);
    expect(() =>
      apply(created, {
        type: "bundle",
        role: "supplier",
        supplier: "delta-dental",
        bundle: saved,
        remove: true,
      }),
    ).toThrow(ShopError);
  });

  it("BUNDLES-ADMIN refuses a component from another supplier and an offer that does not exist", () => {
    const store = shop();
    const bundle = draft(store);
    expect(() =>
      apply(store, {
        type: "bundle",
        role: "admin",
        bundle: {
          ...bundle,
          components: [
            ...bundle.components,
            { offerId: offerId("D102", "delta-dental"), quantity: 1 },
          ],
        },
      }),
    ).toThrow(ShopError);
    expect(() =>
      apply(store, {
        type: "bundle",
        role: "admin",
        bundle: { ...bundle, components: [{ offerId: "D999@nowhere", quantity: 1 }] },
      }),
    ).toThrow(ShopError);
  });

  it("BUNDLES-ADMIN refuses the same offer listed twice", () => {
    const store = shop();
    const bundle = draft(store);
    const twice = { ...bundle, components: [bundle.components[0], bundle.components[0]] };
    expect(() => apply(store, { type: "bundle", role: "admin", bundle: twice })).toThrow(
      ShopError,
    );
    // The way to say two of something is a quantity, not a second row.
    const quantity = {
      ...bundle,
      components: [{ ...bundle.components[0], quantity: 2 }],
    };
    expect(
      apply(store, { type: "bundle", role: "admin", bundle: quantity }).bundles!.find(
        (row) => row.id === "KIT-9",
      )!.components[0].quantity,
    ).toBe(2);
  });

  it("BUNDLES-ADMIN refuses a bundle id a product already uses", () => {
    const store = shop();
    expect(() =>
      apply(store, { type: "bundle", role: "admin", bundle: draft(store, "D101") }),
    ).toThrow(ShopError);
  });
});
