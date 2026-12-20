import type { MaybeAsyncResult } from "@shop/core/result/result";
import type { ProductList, ProductScope } from "../model/responses/products";

export interface ProductsRepository {
  list(scope: ProductScope): MaybeAsyncResult<ProductList>;
}
