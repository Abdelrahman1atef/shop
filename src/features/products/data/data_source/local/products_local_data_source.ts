import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { ProductsDataSource } from "../products_data_source";
import type { ProductList, ProductScope } from "../../model/responses/products";

export class ProductsLocalDataSource implements ProductsDataSource {
  constructor(private readonly shop: ShopRepository) {}

  list({ role, owner, status, query, limit }: ProductScope): ProductList {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    const shop = result.value;
    const products = shop.products.filter(
      (product) => role === "admin" || product.owner === role,
    );
    const visible = products
      .filter((product) => owner === "all" || owner === product.owner)
      .filter((product) => status === "All" || product.status === status)
      .filter((product) =>
        [
          product.name,
          product.ar,
          product.id,
          product.brand,
          ...shop.categories
            .filter((category) => category.id === product.category)
            .flatMap((category) => [category.name, category.ar]),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      );
    return {
      products: limit ? visible.slice(0, limit) : visible,
      total: visible.length,
    };
  }
}
