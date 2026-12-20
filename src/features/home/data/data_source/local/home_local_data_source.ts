import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { HomeDataSource } from "../home_data_source";
import type { HomeHighlights } from "../../model/responses/home_highlights";

export class HomeLocalDataSource implements HomeDataSource {
  constructor(private readonly shop: ShopRepository) {}

  highlights(): HomeHighlights {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    const shop = result.value;
    return {
      banners: shop.banners.filter((banner) => banner.visible),
      categories: shop.categories.filter((category) => category.listed),
      bestSellers: shop.products
        .filter((product) => product.status === "Published")
        .sort((a, b) => b.sales - a.sales)
        .slice(0, 8),
      pages: shop.pages,
    };
  }
}
