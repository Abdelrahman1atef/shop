// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { shopSchema } from "@shop/shared/domain/shop";
import { productFromCard } from "@shop/shared/state/catalog";
import { demoShopJson, writeDemoSnapshot } from "@shop/shared/data/demo/install";
import { shopStorageKey } from "@shop/shared/data/storage_keys";
import { store } from "@shop/shared/data/shop_storage";

/**
 * The boot, run for real: the snapshot it writes is the snapshot the app then reads.
 *
 * A first load in API mode used to write the demo scaffold with the API's products dropped into
 * it. The products were the API's, but the cart, the orders, the reviews and the sellers were
 * still the demo customer's - and the store's own schema checks that those agree with the
 * products. The snapshot failed, the samples were installed and the buyer got a bar saying their
 * saved data was damaged, while the grid kept showing the API's listings because it reads them
 * through its own data source. Nothing here catches a throw: the throw is the bug.
 */

const card = {
  id: "p-1",
  name: "Filtek Universal Composite",
  nameEn: "Filtek Universal Composite",
  nameAr: "فيلتك يونيفرسال كومبوزيت",
  brand: "3M",
  categoryId: "restorative",
  priceFrom: 2400,
  offersCount: 1,
  inStock: true,
  imageKey: "products/p-1/front.jpg",
  addedAt: "2027-01-01T10:00:00.000Z",
  offerId: "o-1",
  offerSupplierId: "sup-api-1",
  offerStock: 12,
};

const apiCategory = {
  id: "restorative",
  name: "Restorative",
  ar: "الترميم",
  image: 0,
  template: "Restorative",
  listed: true,
  version: 1,
};

beforeEach(() => {
  vi.stubEnv("VITE_CATALOG_SOURCE", "api");
  localStorage.clear();
});

it("reads back a record whose catalogue was replaced but whose references were not", async () => {
  const result = await writeDemoSnapshot({
    products: 6,
    force: true,
    catalogue: { products: [productFromCard(card)], categories: [apiCategory] },
  });
  expect(result.installed).toBe(true);

  // The payload as it sits in storage, read by the schema the app reads it with.
  const raw = localStorage.getItem(shopStorageKey);
  expect(raw).not.toBeNull();
  const payload = shopSchema.parse(JSON.parse(raw as string));
  expect(payload.products.map((product) => product.id)).toEqual(["p-1"]);
  expect(payload.categories.map((category) => category.id)).toEqual(["restorative"]);
  // The demo customer's own things are not in an API store.
  expect(payload.cart).toEqual([]);
  expect(payload.orders).toEqual([]);
  expect(payload.suppliers ?? []).toEqual([]);

  // And the store the screens read from took it, rather than falling back to the samples.
  const snapshot = store.snapshot();
  expect(snapshot.products.map((product) => product.id)).toEqual(["p-1"]);
  expect(store.damaged()).toBeNull();
  expect(store.warning()).toBe("");
});

it("heals a record written before the reconciliation existed", () => {
  // The shape the pass found on a clean profile: the API's products and categories, the sample
  // store underneath, and every reference into the catalogue still naming a demo listing.
  const hybrid = {
    ...JSON.parse(demoShopJson({ products: 6 })),
    products: [productFromCard(card)],
    categories: [apiCategory],
    cart: [{ id: "D105", offerId: "D105@damietta", quantity: 2 }],
    saved: ["D101"],
    recentlyViewed: ["D125"],
  };
  localStorage.setItem(shopStorageKey, JSON.stringify(hybrid));
  window.dispatchEvent(new StorageEvent("storage", { key: shopStorageKey }));

  const snapshot = store.snapshot();
  expect(snapshot.products.map((product) => product.id)).toEqual(["p-1"]);
  expect(snapshot.cart).toEqual([]);
  expect(store.damaged()).toBeNull();
});
