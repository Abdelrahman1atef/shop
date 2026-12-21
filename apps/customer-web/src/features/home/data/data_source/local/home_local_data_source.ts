import type { ShopRepository } from "@shop/shared/data/repo/shop_repository";
import { homeSection, pickedInOrder } from "@shop/shared/domain/home";
import type { HomeDataSource } from "../home_data_source";
import type { HomeHighlights } from "../../model/responses/home_highlights";

/**
 * The home page the admin composed: each row is filtered and sized by its own section, so a row
 * the admin hid never reaches the screen and a row the admin curated shows exactly those items.
 */
export class HomeLocalDataSource implements HomeDataSource {
  constructor(private readonly shop: ShopRepository) {}

  highlights(): HomeHighlights {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    const shop = result.value;
    const { home } = shop;
    const hero = homeSection(home, "hero");
    const strip = homeSection(home, "categories");
    const best = homeSection(home, "bestSellers");
    const published = shop.products.filter((product) => product.status === "Published");
    return {
      home,
      banners: shop.banners.filter((banner) => banner.visible).slice(0, hero.limit),
      categories: pickedInOrder(
        strip.categories,
        shop.categories.filter((category) => category.listed),
      ).slice(0, strip.limit),
      bestSellers: (
        best.products.length
          ? pickedInOrder(best.products, published)
          : [...published].sort((a, b) => b.sales - a.sales)
      ).slice(0, best.limit),
      pages: shop.pages,
    };
  }
}
