import type { ShopRepository } from "@shop/shared/data/repo/shop_repository";
import type { HomePageDataSource } from "../home_page_data_source";
import type { HomePageList } from "../../model/responses/home_sections";

export class HomePageLocalDataSource implements HomePageDataSource {
  constructor(private readonly shop: ShopRepository) {}

  list(): HomePageList {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    const shop = result.value;
    return {
      sections: shop.home.sections,
      categories: shop.categories,
      products: shop.products.map(({ id, name, ar, status }) => ({
        id,
        name,
        ar,
        status,
      })),
    };
  }
}
