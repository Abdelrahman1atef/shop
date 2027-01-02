import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { PrismaClient } from "@prisma/client";
import type { Facets, ProductCard, ProductPage } from "@shop/contract/catalog";
import type { ProductView } from "@shop/contract/catalogue";
import { errors, ok } from "../http/envelope.js";
import type { Env } from "../env.js";

/**
 * F2.2: the product grid, its search and its filters.
 *
 * The public read has one rule above all others: a card exists only when the product is
 * PUBLISHED and at least one of its offers is PUBLISHED by an ACTIVE supplier. A draft, a hidden
 * product, or a product whose last offer was taken off the shelf is absent — not shown with a
 * stale price. Prices and stock are read on every request, never carried over.
 *
 * The facets are counted over the same filtered population, so the numbers under the filters
 * describe what the person would actually get if they pressed one.
 */

const PER_PAGE = 24;
const SORTS = ["newest", "price-asc", "price-desc", "name"] as const;
type Sort = (typeof SORTS)[number];

type Filters = {
  language: "ar" | "en";
  page: number;
  perPage: number;
  sort: Sort;
  search: string;
  categoryId?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
};

const languageOf = (value: unknown): "ar" | "en" => (value === "en" ? "en" : "ar");

function numberOrUndefined(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : undefined;
}

function parseFilters(query: Record<string, unknown>): Filters {
  const sort = (query.sort ?? "newest") as Sort;
  if (!SORTS.includes(sort)) {
    throw errors.validation(`sort: use one of ${SORTS.join(", ")}.`);
  }
  const page = numberOrUndefined(query.page) ?? 1;
  const perPage = Math.min(numberOrUndefined(query.perPage) ?? PER_PAGE, 100);
  return {
    language: languageOf(query.lang),
    page: page < 1 ? 1 : page,
    perPage: perPage < 1 ? PER_PAGE : perPage,
    sort,
    search: typeof query.q === "string" ? query.q.trim() : "",
    categoryId: typeof query.category === "string" && query.category ? query.category : undefined,
    brand: typeof query.brand === "string" && query.brand ? query.brand : undefined,
    minPrice: numberOrUndefined(query.minPrice),
    maxPrice: numberOrUndefined(query.maxPrice),
  };
}

/** The rows a person is allowed to see, before any filter of theirs is applied. */
function visibleWhere() {
  return {
    status: "PUBLISHED" as const,
    offers: { some: { status: "PUBLISHED" as const, supplier: { status: "ACTIVE" as const } } },
  };
}

/**
 * The listing the card's price comes from. A buyer who adds from the grid gets the same seller
 * and the same price the product page would open with, so the card has to name the offer rather
 * than leave the cart to guess one.
 */
/** A seller's row as the catalogue carries it, in both languages and with its terms. */
type SellerRow = {
  id: string;
  name: string;
  nameAr: string;
  initials: string;
  fee: unknown;
  prepDays: number;
  rating: number;
  area: string;
  returnWindowDays: number;
  returnPolicy: string;
  returnPolicyAr: string;
  status: "ACTIVE" | "SUSPENDED";
};

function sellerOf(row: SellerRow) {
  return {
    id: row.id,
    name: row.name,
    ar: row.nameAr,
    initials: row.initials,
    fee: row.fee === null ? null : Number(row.fee),
    prepDays: row.prepDays,
    rating: row.rating,
    area: row.area,
    returnWindowDays: row.returnWindowDays,
    returnPolicy: row.returnPolicy,
    returnPolicyAr: row.returnPolicyAr,
    status: row.status,
  };
}

function leadOfferOf<
  T extends { id: string; supplierId: string; price: bigint; stock: number; supplier?: SellerRow },
>(offers: T[]) {
  const withStock = offers.filter((offer) => offer.stock > 0);
  const pool = withStock.length ? withStock : offers;
  return pool.reduce<(typeof pool)[number] | undefined>(
    (cheapest, offer) => (!cheapest || offer.price < cheapest.price ? offer : cheapest),
    undefined,
  );
}

function cardOf(
  row: {
    id: string;
    nameEn: string;
    nameAr: string;
    brand: string;
    categoryId: string;
    addedAt: Date;
    images: { storageKey: string }[];
    offers: {
      id: string;
      supplierId: string;
      price: bigint;
      stock: number;
      supplier: SellerRow;
    }[];
  },
  language: "ar" | "en",
): ProductCard {
  const prices = row.offers.map((offer) => Number(offer.price));
  const lead = leadOfferOf(row.offers);
  return {
    id: row.id,
    name: language === "en" ? row.nameEn : row.nameAr,
    nameEn: row.nameEn,
    nameAr: row.nameAr,
    brand: row.brand,
    categoryId: row.categoryId,
    priceFrom: prices.length ? Math.min(...prices) : 0,
    offersCount: row.offers.length,
    inStock: row.offers.some((offer) => offer.stock > 0),
    imageKey: row.images[0]?.storageKey ?? null,
    addedAt: row.addedAt.toISOString(),
    offerId: lead?.id ?? null,
    offerSupplierId: lead?.supplierId ?? null,
    offerStock: lead?.stock ?? 0,
    // The card's price comes from one seller's listing, so the card says which seller and what
    // its terms are: the storefront has no supplier book of its own to look them up in.
    offerSupplier: lead?.supplier ? sellerOf(lead.supplier) : null,
  };
}

function tagFor(scope: string, basis: string): string {
  return `W/"products-${createHash("sha1").update(`${scope}|${basis}`).digest("hex").slice(0, 20)}"`;
}

function notModified(ifNoneMatch: string | string[] | undefined, tag: string): boolean {
  const header = Array.isArray(ifNoneMatch) ? ifNoneMatch[0] : ifNoneMatch;
  if (!header) return false;
  return header.split(",").some((value) => value.trim() === tag || value.trim() === "*");
}

export function registerProductRoutes(app: FastifyInstance, prisma: PrismaClient, env: Env): void {
  void env;

  /**
   * One query for the page and one for the facets, both over the same visible rows: the grid and
   * the counts can never describe two different catalogues.
   */
  async function search(filters: Filters) {
    const where = {
      ...visibleWhere(),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.brand ? { brand: filters.brand } : {}),
      ...(filters.search
        ? {
            OR: [
              { nameEn: { contains: filters.search } },
              { nameAr: { contains: filters.search } },
              { brand: { contains: filters.search } },
            ],
          }
        : {}),
    };

    const rows = await prisma.product.findMany({
      where,
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        offers: {
          where: { status: "PUBLISHED", supplier: { status: "ACTIVE" } },
          include: { supplier: true },
        },
      },
    });

    const cards = rows
      .map((row) => cardOf(row as never, filters.language))
      .filter((card) => {
        // A product whose offers are all off the shelf has no price to show, so it is not in
        // the grid at all.
        if (card.offersCount === 0) return false;
        if (filters.minPrice !== undefined && card.priceFrom < filters.minPrice) return false;
        if (filters.maxPrice !== undefined && card.priceFrom > filters.maxPrice) return false;
        return true;
      });

    cards.sort((a, b) => {
      if (filters.sort === "price-asc") return a.priceFrom - b.priceFrom;
      if (filters.sort === "price-desc") return b.priceFrom - a.priceFrom;
      if (filters.sort === "name") return a.name.localeCompare(b.name, filters.language);
      return b.addedAt.localeCompare(a.addedAt);
    });

    const total = cards.length;
    const lastPage = total === 0 ? 0 : Math.ceil(total / filters.perPage);
    const start = (filters.page - 1) * filters.perPage;
    const page = cards.slice(start, start + filters.perPage);

    const categoryCounts = new Map<string, number>();
    const brandCounts = new Map<string, number>();
    for (const card of cards) {
      categoryCounts.set(card.categoryId, (categoryCounts.get(card.categoryId) ?? 0) + 1);
      brandCounts.set(card.brand, (brandCounts.get(card.brand) ?? 0) + 1);
    }
    const prices = cards.map((card) => card.priceFrom);
    const facets: Facets = {
      categories: [...categoryCounts.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
      brands: [...brandCounts.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
      priceMin: prices.length ? Math.min(...prices) : 0,
      priceMax: prices.length ? Math.max(...prices) : 0,
    };

    const body: ProductPage = {
      language: filters.language,
      page: filters.page,
      perPage: filters.perPage,
      total,
      lastPage,
      items: page,
    };
    return { body, facets, basis: cards.map((card) => `${card.id}:${card.priceFrom}:${card.offersCount}`).join(",") };
  }

  app.get("/api/v1/products", async (request, reply) => {
    const filters = parseFilters(request.query as Record<string, unknown>);
    const { body, basis } = await search(filters);
    const tag = tagFor(`products:${JSON.stringify(filters)}`, basis);
    reply.header("ETag", tag);
    reply.header("Cache-Control", "no-cache");
    if (notModified(request.headers["if-none-match"], tag)) return reply.code(304).send();
    return ok(body);
  });

  app.get("/api/v1/facets", async (request, reply) => {
    const filters = parseFilters({ ...(request.query as Record<string, unknown>), page: 1 });
    const { facets, basis } = await search(filters);
    const tag = tagFor(`facets:${JSON.stringify(filters)}`, basis);
    reply.header("ETag", tag);
    reply.header("Cache-Control", "no-cache");
    if (notModified(request.headers["if-none-match"], tag)) return reply.code(304).send();
    return ok(facets);
  });
  /**
   * F2.3: one product, as the product page reads it.
   *
   * The grid's card carries the facts a card draws and nothing else, which is why the page that
   * a buyer opens from it needs this read: the offer set, the sellers behind it, the specs and
   * the option groups are not in a card. The visibility rule is the list's rule, unchanged — a
   * product that the grid would not show is a 404 here, not a page with a price on it.
   */
  app.get<{ Params: { id: string } }>("/api/v1/products/:id", async (request, reply) => {
    const language = languageOf((request.query as { lang?: string }).lang);
    const row = await prisma.product.findFirst({
      where: { id: request.params.id, ...visibleWhere() },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        optionGroups: { orderBy: { sortOrder: "asc" } },
        offers: {
          where: { status: "PUBLISHED", supplier: { status: "ACTIVE" } },
          include: { supplier: true },
          orderBy: { price: "asc" },
        },
      },
    });
    if (!row) throw errors.notFound("This product is not available.");

    const specs = Array.isArray(row.specs)
      ? (row.specs as unknown[]).filter((value): value is string => typeof value === "string")
      : [];
    const offers = row.offers.map((offer) => ({
      id: offer.id,
      productId: offer.productId,
      supplier: sellerOf(offer.supplier),
      price: Number(offer.price),
      original: offer.originalPrice === null ? null : Number(offer.originalPrice),
      stock: offer.stock,
      // A single-unit listing is stored as 0 and means "no pack"; the contract says null.
      packSize: offer.packSize >= 2 ? offer.packSize : null,
      status: offer.status,
      version: offer.version,
    }));
    const prices = offers.map((offer) => offer.price);
    const reviews = await prisma.review.aggregate({
      where: { productId: row.id },
      _avg: { rating: true },
      _count: { _all: true },
    });

    const body: ProductView = {
      id: row.id,
      categoryId: row.categoryId,
      name: language === "en" ? row.nameEn : row.nameAr,
      ar: row.nameAr,
      description: row.descriptionEn ?? undefined,
      descriptionAr: row.descriptionAr ?? undefined,
      brand: row.brand,
      image: row.images[0]?.storageKey ?? null,
      images: row.images.map((image) => image.storageKey),
      specs,
      optionGroups: row.optionGroups.map((group) => ({
        name: group.name,
        values: Array.isArray(group.values)
          ? (group.values as unknown[]).filter((value): value is string => typeof value === "string")
          : [],
        initial: group.initial,
      })),
      offers,
      priceFrom: prices.length ? Math.min(...prices) : null,
      priceTo: prices.length ? Math.max(...prices) : null,
      packVariants: offers
        .filter((offer) => offer.packSize !== null)
        .map((offer) => String(offer.packSize)),
      inStock: offers.some((offer) => offer.stock > 0),
      purchasable: offers.length > 0,
      rating: reviews._avg.rating === null ? null : Number(reviews._avg.rating),
      reviewCount: reviews._count._all,
      status: row.status,
      version: row.version,
    };

    const tag = tagFor(
      `product:${row.id}:${language}`,
      `${row.version}|${offers.map((offer) => `${offer.id}:${offer.price}:${offer.stock}`).join(",")}`,
    );
    reply.header("ETag", tag);
    reply.header("Cache-Control", "no-cache");
    if (notModified(request.headers["if-none-match"], tag)) return reply.code(304).send();
    return ok(body);
  });
}
