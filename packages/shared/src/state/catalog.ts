import { createApiConsumer } from "@shop/core/http/client";
import { err, ok, type Result } from "@shop/core/result/result";
import { failure, type Failure } from "@shop/core/result/failure";
import type { ApiConsumer } from "@shop/core/http/api_consumer";
import {
  facetsSchema,
  productPageSchema,
  type Facets,
  type ProductCard,
  type ProductPage,
} from "@shop/contract/catalog";
import {
  productViewSchema,
  type ProductView,
  type SellerSummary,
} from "@shop/contract/catalogue";
import type { Offer } from "../domain/offers";
import type { Supplier } from "../domain/suppliers";
import type { Product, Shop } from "../domain/shop";
import { fetchCategories } from "./categories";

/**
 * The catalogue, read from the API and mapped onto the shape the screens already render.
 *
 * The screens were built on the store's own product record, and that is what they keep receiving:
 * an API card or a product view is mapped onto it here, so no screen learns a second vocabulary.
 * The mapping is deliberately partial and says so in one place rather than in each screen — a
 * card carries a price but not a gallery, and the option groups, specs and per-seller offers
 * live on the product read only.
 */

let api = createApiConsumer();

/** The one seam, the same way the session and the categories have one. */
export function setCatalogTransport(next: ApiConsumer | null): void {
  api = next ?? createApiConsumer();
}

export type CatalogLanguage = "ar" | "en";

export const languageOf = (value: string): CatalogLanguage =>
  value === "en" ? "en" : "ar";

/** One filter option and how many products choosing it would leave. */
export type CatalogFacetCount = { value: string; count: number };

/**
 * The counts the filter panel prints, structurally the shape the panel already takes. It is
 * declared here rather than imported from the app so this package stays free of app types.
 */
export type CatalogFacetCounts = {
  total: number;
  brands: CatalogFacetCount[];
  categories: CatalogFacetCount[];
  sizes: (CatalogFacetCount & { group: string; label: string })[];
  packs: CatalogFacetCount[];
  sellers: (CatalogFacetCount & { name?: string })[];
};

/**
 * What a card reports as its shelf. The card carries `inStock` and the lead offer's own count;
 * when the lead offer count is absent the grid uses this, so the low-stock badge and the
 * stepper's ceiling never invent a number the API did not send.
 */
export const UNKNOWN_SHELF = 9999;

/** The lead offer a card names, so a card's add writes the line the product page would write. */
function leadOfferOf(card: ProductCard): Offer | undefined {
  if (!card.offerId || !card.offerSupplierId) return undefined;
  return {
    id: card.offerId,
    productId: card.id,
    supplier: card.offerSupplierId,
    price: Math.max(1, card.priceFrom),
    stock: card.offerStock,
    // The API's offer rows carry no SKU; the offer's own id is the listing identifier, which is
    // the same fallback the product page already uses for a product without a SKU.
    sku: card.offerId,
    status: "Published",
    version: 1,
  };
}

/**
 * A grid card as the storefront's product. What a card cannot carry is left as the screen's own
 * empty case rather than filled in: no pack, no option groups, no gallery, no sales count.
 */
export function productFromCard(card: ProductCard): Product {
  const offer = leadOfferOf(card);
  return {
    id: card.id,
    // Both names travel, so `label()` picks the one the interface is in without a refetch.
    name: card.nameEn,
    ar: card.nameAr,
    brand: card.brand,
    category: card.categoryId,
    // The API's storage key is not a URL the storefront can load, so the listing says it has no
    // photo and the screens draw an empty frame rather than a sample sheet's first cell.
    image: 0,
    photoMissing: true,
    price: Math.max(1, card.priceFrom),
    stock: card.inStock ? Math.max(1, card.offerStock || UNKNOWN_SHELF) : 0,
    offers: offer ? [offer] : [],
    owner: "admin",
    status: "Published",
    sales: 0,
    addedAt: card.addedAt,
    version: 1,
  } as Product;
}

/** The product page's product: everything the API's product read carries. */
export function productFromView(view: ProductView): Product {
  const offers: Offer[] = view.offers.map((offer) => ({
    id: offer.id,
    productId: offer.productId,
    supplier: offer.supplier.id,
    price: Math.max(1, offer.price),
    original: offer.original ?? undefined,
    stock: offer.stock,
    sku: offer.id,
    packSize: offer.packSize ?? undefined,
    status: "Published",
    version: offer.version,
  }));
  const shelf = offers.reduce((sum, offer) => sum + offer.stock, 0);
  return {
    id: view.id,
    // The product read resolves `name` for the language it was asked in, and carries `ar`.
    name: view.name,
    ar: view.ar,
    brand: view.brand,
    category: view.categoryId,
    image: 0,
    photoMissing: true,
    price: view.priceFrom ?? 1,
    stock: Math.min(shelf, 9999),
    offers,
    optionGroups: view.optionGroups,
    specs: view.specs,
    ...(view.description ? { description: view.description } : {}),
    ...(view.descriptionAr ? { descriptionAr: view.descriptionAr } : {}),
    owner: "admin",
    status: "Published",
    sales: 0,
    version: view.version,
  } as Product;
}

/**
 * The counts the filter panel prints. The API counts categories and brands over the filtered
 * population and gives the price range; it has no size, pack or seller facet, so those lists are
 * empty and the panel draws no group for them. `total` is the grid's own total, passed in by the
 * caller that read the page.
 */
export function facetsFromApi(facets: Facets, total: number): CatalogFacetCounts {
  return {
    total,
    brands: facets.brands.map((facet) => ({ value: facet.value, count: facet.count })),
    categories: facets.categories.map((facet) => ({ value: facet.value, count: facet.count })),
    sizes: [],
    packs: [],
    sellers: [],
  };
}

/** What the API's product list takes. */
export type CatalogApiParams = {
  language: CatalogLanguage;
  page: number;
  perPage: number;
  sort?: string;
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
};

export function toQueryString(params: CatalogApiParams): string {
  const search = new URLSearchParams();
  search.set("lang", params.language);
  search.set("page", String(params.page));
  search.set("perPage", String(params.perPage));
  if (params.sort) search.set("sort", params.sort);
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  if (params.brand) search.set("brand", params.brand);
  if (params.minPrice !== undefined) search.set("minPrice", String(params.minPrice));
  if (params.maxPrice !== undefined) search.set("maxPrice", String(params.maxPrice));
  return search.toString();
}

export function fetchProducts(params: CatalogApiParams) {
  return api.get(`/products?${toQueryString(params)}`, productPageSchema);
}

export function fetchFacets(params: CatalogApiParams) {
  return api.get(`/facets?${toQueryString(params)}`, facetsSchema);
}

export function fetchProduct(id: string, language: CatalogLanguage) {
  return api.get(
    `/products/${encodeURIComponent(id)}?lang=${language}`,
    productViewSchema,
  );
}

/** The page the grid reads, as the storefront's own product list. */
export function productsFromPage(page: ProductPage): {
  products: Product[];
  total: number;
} {
  return { products: page.items.map(productFromCard), total: page.total };
}

/**
 * The product page's product plus the shelf it belongs to, from the two reads the API offers: the
 * product itself, and the same category's newest listings for "you may also like". A product the
 * API does not serve answers an empty product, which is the page's own unavailable case.
 */
export async function fetchProductDetails(
  id: string,
  language: CatalogLanguage,
  relatedLimit: number,
): Promise<Result<{ product?: Product; related: Product[]; suppliers: Supplier[] }, Failure>> {
  const answer = await fetchProduct(id, language);
  if (answer.isErr()) {
    if (answer.error.code === "unavailable")
      return ok({ product: undefined, related: [], suppliers: [] });
    return err(answer.error);
  }
  const view = answer.value;
  const related = await fetchProducts({
    language,
    page: 1,
    perPage: relatedLimit + 1,
    category: view.categoryId,
    sort: "newest",
  });
  return ok({
    product: productFromView(view),
    suppliers: suppliersFromView(view),
    related: related.isOk()
      ? related.value.items
          .filter((card) => card.id !== id)
          .slice(0, relatedLimit)
          .map(productFromCard)
      : [],
  });
}

/** The switch that keeps the demo dataset for local work without deleting it. */
export type CatalogSource = "api" | "demo";

export function catalogSource(): CatalogSource {
  const declared =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_CATALOG_SOURCE as string | undefined)
      : undefined;
  return declared === "demo" ? "demo" : "api";
}

export { failure };

/**
 * The catalogue the store holds, read in one go: the categories the navigation offers and the
 * listings the cart, the favourites and an order line have to resolve against.
 *
 * This is the seed of the store's product list, not its lifetime: a grid page or a product page
 * refreshes the entries it draws, so a price or a stock that moved reaches the store rather than
 * sitting in it. Paging stops at a cap because the store's list is there to resolve a line the
 * buyer picked, not to mirror the whole catalogue.
 */
export async function fetchCatalogue(
  language: CatalogLanguage = "ar",
  pages = 5,
): Promise<{ products: Product[]; categories: CategoryLike[]; suppliers: Supplier[] } | null> {
  const categories = await fetchCategories(language);
  const products: Product[] = [];
  const cards: ProductCard[] = [];
  for (let page = 1; page <= pages; page += 1) {
    const answer = await fetchProducts({ language, page, perPage: 100, sort: "newest" });
    if (answer.isErr()) return null;
    cards.push(...answer.value.items);
    products.push(...answer.value.items.map(productFromCard));
    if (page >= answer.value.lastPage) break;
  }
  return {
    products,
    categories: categories ?? [],
    suppliers: suppliersFromCards(cards),
  };
}

/**
 * A seller as the catalogue describes it, in the shape the screens already read.
 *
 * The API sends the whole seller with every offer - name in both languages, initials, the
 * preparation time, the return window and its sentence - and the storefront used to keep the id
 * and drop the rest. Every screen that names a seller resolves it from the store's own book
 * (`supplierById`), so without this the comparison printed the raw id where a name belongs and
 * the buy box fell back to default terms.
 */
export function supplierFromSummary(summary: SellerSummary): Supplier {
  return {
    id: summary.id,
    name: summary.name,
    ar: summary.ar,
    initials: summary.initials,
    ...(summary.fee === null ? {} : { fee: summary.fee }),
    prepDays: summary.prepDays,
    rating: summary.rating,
    area: summary.area,
    policy: summary.returnPolicy.slice(0, 80),
    returnWindowDays: summary.returnWindowDays,
    returnPolicy: summary.returnPolicy,
    returnPolicyAr: summary.returnPolicyAr,
    status: summary.status === "ACTIVE" ? "active" : "suspended",
  } as Supplier;
}

/**
 * The sellers the grid's cards name.
 *
 * A card's price comes from one seller's listing, and the card carries that seller with its terms.
 * The storefront holds no supplier book of its own in API mode, so without collecting these the
 * screens that resolve a seller from the book - the card's own dispatch chip, checkout's grouping
 * - had nothing to read and fell back to defaults.
 */
export function suppliersFromCards(cards: ProductCard[]): Supplier[] {
  return cards
    .map((card) => card.offerSupplier)
    .filter((seller): seller is NonNullable<typeof seller> => !!seller)
    .map((seller) => supplierFromSummary(seller));
}

/** The sellers named by one product read, which is where the full terms travel. */
export function suppliersFromView(view: ProductView): Supplier[] {
  return view.offers.map((offer) => supplierFromSummary(offer.supplier));
}

/** The store's own category shape, as the categories read maps it. */
export type CategoryLike = Shop["categories"][number];
