import type { Product } from "@shop/shared/domain/shop";
import {
  facetsFromApi,
  fetchFacets,
  fetchProducts,
  fetchProductDetails,
  productFromCard,
  type CatalogApiParams,
  type CatalogLanguage,
} from "@shop/shared/state/catalog";
import type { CatalogDataSource } from "../catalog_data_source";
import type {
  CatalogFacets,
  CatalogProduct,
  CatalogProducts,
  CatalogQuery,
} from "../../model/responses/catalog_products";
import { isCollection } from "../../model/enums/collections";

/**
 * The catalog, read from the API.
 *
 * The storefront's own scopes and sorts are translated here rather than in the screens: the API
 * takes a category, a search, a price range, a brand and a page. What it has no equivalent for
 * is dropped rather than guessed — the size, pack, seller and "arrives tomorrow" filters, and the
 * "best selling" order (the API sorts by newest, price or name, and carries no sales figure). A
 * scope the API does not model (Wishlist, Packages, Offers) reads the newest listings, which is
 * the catalogue it does have.
 */
const sortOf = (sort: string): string => {
  if (sort === "Price low to high") return "price-asc";
  if (sort === "Price high to low") return "price-desc";
  return "newest";
};

const languageFrom = (): CatalogLanguage =>
  typeof document !== "undefined" &&
  (document.documentElement.lang || "").toLowerCase().startsWith("en")
    ? "en"
    : "ar";

function paramsFor(
  { scope, search, sort, filters = {}, page = 0, pageSize = 24 }: CatalogQuery,
  language: CatalogLanguage,
  paged: boolean,
): CatalogApiParams {
  const collection = isCollection(scope);
  const category =
    !collection && scope !== "Wishlist" && scope !== "Search results"
      ? (scope as string)
      : filters.category;
  return {
    language,
    page: paged ? page + 1 : 1,
    perPage: pageSize,
    sort: sortOf(sort),
    q: search.trim() || undefined,
    category: category || undefined,
    brand: filters.brand,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
  };
}

export class CatalogRemoteDataSource implements CatalogDataSource {
  async list(query: CatalogQuery): Promise<CatalogProducts> {
    const answer = await fetchProducts(paramsFor(query, languageFrom(), true));
    if (answer.isErr()) throw new Error(answer.error.message);
    return {
      products: answer.value.items.map(productFromCard),
      total: answer.value.total,
    };
  }

  /**
   * The counts the filter panel prints. The API counts the facets and the grid separately, so
   * this read asks for both: the counts, and a one-row page for the total the panel prints.
   */
  async facets(query: CatalogQuery): Promise<CatalogFacets> {
    const params = paramsFor(query, languageFrom(), false);
    const [facets, page] = await Promise.all([
      fetchFacets(params),
      fetchProducts({ ...params, perPage: 1 }),
    ]);
    if (facets.isErr()) throw new Error(facets.error.message);
    return facetsFromApi(facets.value, page.isOk() ? page.value.total : 0);
  }

  /** The page's product, read through the product read the API serves. */
  async product(id: string): Promise<CatalogProduct | undefined> {
    const details = await fetchProductDetails(id, languageFrom(), 0);
    if (details.isErr()) throw new Error(details.error.message);
    return details.value.product;
  }

  async related(product: Product, limit: number): Promise<Product[]> {
    const details = await fetchProductDetails(product.id, languageFrom(), limit);
    if (details.isErr()) throw new Error(details.error.message);
    return details.value.related;
  }
}
