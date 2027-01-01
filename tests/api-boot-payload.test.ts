// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { err, ok } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import { shopSchema } from "@shop/shared/domain/shop";
import {
  productFromCard,
  setCatalogTransport,
} from "@shop/shared/state/catalog";
import { fetchCategories, setCategoriesTransport } from "@shop/shared/state/categories";

/**
 * What an API-mode store is born holding, read back through the schema that reads it.
 *
 * The boot writes the API's catalogue into the snapshot the store then parses on every load. A
 * payload that does not parse is not a store with a hole in it: the whole snapshot is rejected,
 * the samples are installed instead, and the buyer gets a bar saying the saved data was damaged.
 * Nothing tested that path before, because the demo suite never leaves demo mode and the mapper
 * casts into the store's product type, so a field the schema refuses is invisible to the
 * compiler.
 */

const card = {
  id: "p-1",
  name: "Filtek Universal Composite",
  nameEn: "Filtek Universal Composite",
  nameAr: "فيلتك يونيفرسال كومبوزيت",
  brand: "3M",
  // The API's categories are rows with their own ids - a slug in the seed - not the eight names
  // this shop was written with.
  categoryId: "restorative",
  priceFrom: 2400,
  offersCount: 1,
  inStock: true,
  imageKey: "products/p-1/front.jpg",
  addedAt: "2027-01-01T10:00:00.000Z",
  offerId: "o-1",
  offerSupplierId: "sup-1",
  offerStock: 12,
};

const apiCategory = {
  id: "restorative",
  parentId: null,
  name: "Restorative",
  nameEn: "Restorative",
  nameAr: "الترميم",
  imageKey: null,
  listed: true,
  version: 1,
  sortOrder: 1,
  children: [],
};

const transport = (answer: "ok" | "fail") => ({
  get: async () =>
    answer === "ok"
      ? ok({ language: "en" as const, items: [apiCategory] })
      : err(failure("unavailable", "Categories are unavailable.")),
  post: async () => err(failure("unavailable", "Not used.")),
  put: async () => err(failure("unavailable", "Not used.")),
  patch: async () => err(failure("unavailable", "Not used.")),
  delete: async () => err(failure("unavailable", "Not used.")),
});

beforeEach(() => {
  vi.stubEnv("VITE_CATALOG_SOURCE", "api");
  setCategoriesTransport(transport("ok") as never);
});

afterEach(() => {
  setCategoriesTransport(null);
  setCatalogTransport(null);
  vi.unstubAllEnvs();
});

it("a product the API supplied satisfies the store's product schema", () => {
  const parsed = shopSchema.shape.products.safeParse([productFromCard(card)]);
  expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
});

it("a category the API supplied satisfies the store's category schema", async () => {
  const rows = await fetchCategories("en");
  const parsed = shopSchema.shape.categories.safeParse(rows);
  expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
});

it("a product the API supplied names a category the store is holding", async () => {
  // The snapshot also checks that every product's category exists in the shop's own list: a
  // product whose category the store dropped is a listing a buyer cannot reach.
  const categories = (await fetchCategories("en")) ?? [];
  const shop = {
    products: [productFromCard(card)],
    categories,
  };
  const parsed = shopSchema.shape.products.safeParse(shop.products);
  expect(parsed.success).toBe(true);
  expect(categories.some((c) => c.id === "restorative")).toBe(true);
});
