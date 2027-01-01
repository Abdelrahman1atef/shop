import { err, ok, type MaybeAsyncResult } from "@shop/core/result/result";
import { toFailure } from "@shop/core/result/error_handler";
import type { Product } from "@shop/shared/domain/shop";
import type { CatalogDataSource } from "../data_source/catalog_data_source";
import type {
  CatalogFacets,
  CatalogProduct,
  CatalogProducts,
  CatalogQuery,
} from "../model/responses/catalog_products";
import type { CatalogRepository } from "./catalog_repository";

/**
 * Settles one read into the repository's answer. The demo store answers now and the API answers
 * later; a thrown error and a rejected promise are the same failure to the screen.
 */
function settle<T>(read: () => T | Promise<T>): MaybeAsyncResult<T> {
  try {
    const answer = read();
    return answer instanceof Promise
      ? answer.then(
          (value) => ok(value),
          (error: unknown) => err(toFailure(error)),
        )
      : ok(answer);
  } catch (error) {
    return err(toFailure(error));
  }
}

export class CatalogRepositoryImpl implements CatalogRepository {
  constructor(private readonly source: CatalogDataSource) {}

  list(query: CatalogQuery): MaybeAsyncResult<CatalogProducts> {
    return settle(() => this.source.list(query));
  }

  facets(query: CatalogQuery): MaybeAsyncResult<CatalogFacets> {
    return settle(() => this.source.facets(query));
  }

  product(id: string): MaybeAsyncResult<CatalogProduct | undefined> {
    return settle(() => this.source.product(id));
  }

  related(product: Product, limit: number): MaybeAsyncResult<Product[]> {
    return settle(() => this.source.related(product, limit));
  }
}
