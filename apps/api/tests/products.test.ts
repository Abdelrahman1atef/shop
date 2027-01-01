// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { disconnect, db } from "../src/db";
import { resetLimits } from "../src/http/rate_limit";
import { readEnv } from "../src/env";

/**
 * F2.2: the grid, its search and its filters.
 *
 * The six categories, and the rule that matters most: a card exists only when the product is
 * published and at least one of its offers is published by an active supplier. Prices and stock
 * are read on every request.
 */
const env = readEnv({ ...process.env, NODE_ENV: "test", DATABASE_URL: process.env.DATABASE_URL });
const prisma = db(env.DATABASE_URL);
let app: FastifyInstance;

const stamp = Date.now();
const categoryId = `cat-test-${stamp}`;
const supplierId = `sup-test-${stamp}`;
const liveProduct = `p-live-${stamp}`;
const draftProduct = `p-draft-${stamp}`;
const hiddenProduct = `p-hidden-${stamp}`;
const offerlessProduct = `p-offerless-${stamp}`;
const unique = `ZzTest${stamp}`;

async function get(url: string, headers: Record<string, string> = {}) {
  return app.inject({ method: "GET", url, headers });
}

beforeAll(async () => {
  app = await buildApp(env);
  await app.ready();
  resetLimits();

  await prisma.category.create({
    data: {
      id: categoryId,
      nameEn: "Test Grid Category",
      nameAr: "تصنيف شبكة",
      template: "Test Grid Category",
      listed: true,
      sortOrder: 950,
    },
  });
  await prisma.supplier.create({
    data: {
      id: supplierId,
      name: "Test Supplier",
      nameAr: "مورد للاختبار",
      initials: "TS",
      area: "Cairo",
      policy: "Test",
      returnPolicy: "Test",
      returnPolicyAr: "اختبار",
      status: "ACTIVE",
    },
  });

  const base = {
    categoryId,
    supplierId,
    brand: unique,
    specs: {},
  };
  await prisma.product.create({
    data: { ...base, id: liveProduct, nameEn: `${unique} Live`, nameAr: `${unique} حي`, status: "PUBLISHED" },
  });
  await prisma.product.create({
    data: { ...base, id: draftProduct, nameEn: `${unique} Draft`, nameAr: `${unique} مسودة`, status: "DRAFT" },
  });
  await prisma.product.create({
    data: { ...base, id: hiddenProduct, nameEn: `${unique} Hidden`, nameAr: `${unique} مخفي`, status: "HIDDEN" },
  });
  await prisma.product.create({
    data: {
      ...base,
      id: offerlessProduct,
      nameEn: `${unique} Offerless`,
      nameAr: `${unique} بلا عرض`,
      status: "PUBLISHED",
    },
  });

  await prisma.offer.create({
    data: {
      productId: liveProduct,
      supplierId,
      price: 12500n,
      stock: 7,
      packSize: 1,
      status: "PUBLISHED",
    },
  });
  // A second supplier's offer, dearer: the card must report the cheaper one as priceFrom.
  await prisma.offer.create({
    data: {
      productId: liveProduct,
      supplierId: "kelancare-supply",
      price: 15900n,
      stock: 0,
      packSize: 2,
      status: "PUBLISHED",
    },
  });
  // The offerless product's only offer is hidden, so the product must not appear at all.
  await prisma.offer.create({
    data: {
      productId: offerlessProduct,
      supplierId,
      price: 9900n,
      stock: 3,
      packSize: 1,
      status: "HIDDEN",
    },
  });
});

afterAll(async () => {
  await prisma.offer.deleteMany({ where: { productId: { contains: `-${stamp}` } } });
  await prisma.product.deleteMany({ where: { id: { contains: `-${stamp}` } } });
  await prisma.supplier.deleteMany({ where: { id: supplierId } });
  await prisma.category.deleteMany({ where: { id: categoryId } });
  await app.close();
  await disconnect();
});

describe("product grid", () => {
  it("names the offer a card's price comes from, so a card can add the line it shows", async () => {
    const response = await get(`/api/v1/products?category=${categoryId}&lang=en`);
    const card = response.json().data.items[0];
    // The cheaper offer is the one the card is priced from, and it is the one in stock.
    expect(card.offerId).toBeTruthy();
    expect(card.offerSupplierId).toBe(supplierId);
    expect(card.offerStock).toBe(7);
  });

  it("reads one product with its offers and seller terms, and hides what the grid hides", async () => {
    const live = await get(`/api/v1/products/${liveProduct}?lang=en`);
    expect(live.statusCode).toBe(200);
    const product = live.json().data;
    expect(product.id).toBe(liveProduct);
    expect(product.offers).toHaveLength(2);
    expect(product.priceFrom).toBe(12500);
    expect(product.priceTo).toBe(15900);
    // The seller travels with the terms a buyer needs: preparation, return window, policy.
    expect(product.offers[0].supplier.id).toBe(supplierId);
    expect(product.offers[0].supplier.returnWindowDays).toBeGreaterThanOrEqual(0);
    // A single unit is stored as 0 and the contract says null, never 0.
    expect(product.offers.map((offer: { packSize: number | null }) => offer.packSize)).toContain(null);
  });

  it("answers a draft, a hidden or an offerless product as not found by id too", async () => {
    for (const id of [draftProduct, hiddenProduct, offerlessProduct]) {
      const response = await get(`/api/v1/products/${id}`);
      expect(response.statusCode).toBe(404);
    }
  });

  it("shows a published product with its cheapest offer, how many sellers and its stock", async () => {
    const response = await get(`/api/v1/products?category=${categoryId}&lang=en`);
    expect(response.statusCode).toBe(200);
    const body = response.json().data;
    expect(body.total).toBe(1);
    const card = body.items[0];
    expect(card.id).toBe(liveProduct);
    expect(card.priceFrom).toBe(12500);
    expect(card.offersCount).toBe(2);
    expect(card.inStock).toBe(true);
    expect(card.name).toBe(`${unique} Live`);
  });

  it("counts the facets over the same population the grid shows", async () => {
    const response = await get(`/api/v1/facets?category=${categoryId}`);
    expect(response.statusCode).toBe(200);
    const facets = response.json().data;
    expect(facets.categories).toEqual([{ value: categoryId, count: 1 }]);
    expect(facets.brands).toEqual([{ value: unique, count: 1 }]);
    expect(facets.priceMin).toBe(12500);
    expect(facets.priceMax).toBe(12500);
  });

  it("answers an empty page with the right lastPage past the end, and refuses an invalid sort", async () => {
    const beyond = await get(`/api/v1/products?category=${categoryId}&page=99`);
    expect(beyond.statusCode).toBe(200);
    expect(beyond.json().data.items).toEqual([]);
    expect(beyond.json().data.lastPage).toBe(1);

    const badSort = await get("/api/v1/products?sort=cheapest");
    expect(badSort.statusCode).toBe(422);
    expect(badSort.json().message).toMatch(/sort/i);
  });

  it("keeps drafts, hidden products and products with no published offer out of the grid", async () => {
    const response = await get(`/api/v1/products?category=${categoryId}`);
    const ids = response.json().data.items.map((card: { id: string }) => card.id);
    expect(ids).toContain(liveProduct);
    expect(ids).not.toContain(draftProduct);
    expect(ids).not.toContain(hiddenProduct);
    expect(ids).not.toContain(offerlessProduct);

    // And filtering for a hidden id does not smuggle it in either.
    const filtered = await get(`/api/v1/products?category=${categoryId}&q=${unique} Hidden`);
    expect(filtered.json().data.total).toBe(0);
  });

  it("returns the same ETag twice and answers 304 when it is echoed back", async () => {
    const first = await get(`/api/v1/products?category=${categoryId}`);
    const second = await get(`/api/v1/products?category=${categoryId}`);
    const tag = first.headers.etag as string;
    expect(second.headers.etag).toBe(tag);
    const revalidated = await get(`/api/v1/products?category=${categoryId}`, {
      "if-none-match": tag,
    });
    expect(revalidated.statusCode).toBe(304);
  });

  it("drops a product when its last offer is hidden, and moves the ETag", async () => {
    const before = await get(`/api/v1/products?category=${categoryId}`);
    const tag = before.headers.etag as string;
    expect(before.json().data.total).toBe(1);

    await prisma.offer.updateMany({
      where: { productId: liveProduct },
      data: { status: "HIDDEN" },
    });

    const after = await get(`/api/v1/products?category=${categoryId}`, { "if-none-match": tag });
    expect(after.statusCode).toBe(200);
    expect(after.headers.etag).not.toBe(tag);
    expect(after.json().data.total).toBe(0);

    // Put it back for the rest of the file.
    await prisma.offer.updateMany({ where: { productId: liveProduct }, data: { status: "PUBLISHED" } });
  });

  it("answers an empty page with total 0 when nothing matches", async () => {
    const response = await get("/api/v1/products?q=zzz-nothing-matches-this");
    expect(response.statusCode).toBe(200);
    expect(response.json().data.total).toBe(0);
    expect(response.json().data.items).toEqual([]);
    expect(response.json().data.lastPage).toBe(0);
  });
});
