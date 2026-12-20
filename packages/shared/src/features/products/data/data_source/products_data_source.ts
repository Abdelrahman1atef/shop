import type { ProductList, ProductScope } from "../model/responses/products";

export interface ProductsDataSource {
  list(scope: ProductScope): ProductList;
}
