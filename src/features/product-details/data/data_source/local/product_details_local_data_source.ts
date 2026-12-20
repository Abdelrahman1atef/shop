import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { ProductDetailsDataSource } from "../product_details_data_source";
import type { ProductDetails } from "../../model/responses/product_details";

export class ProductDetailsLocalDataSource implements ProductDetailsDataSource {
  constructor(private readonly shop: ShopRepository) {}

  load(id: string, relatedLimit: number): ProductDetails {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    const products = result.value.products;
    const product = products.find(
      (row) => row.id === id && row.status === "Published",
    );
    const related = product
      ? products
          .filter((other) => other.status === "Published" && other.id !== id)
          .sort(
            (a, b) =>
              Number(b.category === product.category) -
                Number(a.category === product.category) || b.sales - a.sales,
          )
          .slice(0, relatedLimit)
      : [];
    return { product, related };
  }
}
