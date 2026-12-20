import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { Product } from "../../../../shared/domain/shop";
import type { CatalogDataSource } from "../data_source/catalog_data_source";
import type { CatalogQuery } from "../model/responses/catalog_products";
import type { CatalogRepository } from "./catalog_repository";

export class CatalogRepositoryImpl implements CatalogRepository {
  constructor(private readonly source: CatalogDataSource) {}

  list(query: CatalogQuery): MaybeAsyncResult<import("../model/responses/catalog_products").CatalogProducts> {
    try {
      return ok(this.source.list(query));
    } catch (error) {
      return err(toFailure(error));
    }
  }

  product(id: string) {
    try {
      return ok(this.source.product(id));
    } catch (error) {
      return err(toFailure(error));
    }
  }

  related(product: Product, limit: number) {
    try {
      return ok(this.source.related(product, limit));
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
