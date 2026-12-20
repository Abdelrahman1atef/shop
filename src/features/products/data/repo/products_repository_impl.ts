import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { ProductsDataSource } from "../data_source/products_data_source";
import type { ProductList, ProductScope } from "../model/responses/products";
import type { ProductsRepository } from "./products_repository";

export class ProductsRepositoryImpl implements ProductsRepository {
  constructor(private readonly source: ProductsDataSource) {}

  list(scope: ProductScope): MaybeAsyncResult<ProductList> {
    try {
      return ok(this.source.list(scope));
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
