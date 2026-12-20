import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { CategoriesDataSource } from "../categories_data_source";
import type { CategoriesList } from "../../model/responses/categories";

export class CategoriesLocalDataSource implements CategoriesDataSource {
  constructor(private readonly shop: ShopRepository) {}

  list(): CategoriesList {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    return { categories: result.value.categories };
  }
}
