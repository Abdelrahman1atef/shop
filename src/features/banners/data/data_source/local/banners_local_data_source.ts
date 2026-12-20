import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { BannersDataSource } from "../banners_data_source";
import type { BannersList } from "../../model/responses/banners";

export class BannersLocalDataSource implements BannersDataSource {
  constructor(private readonly shop: ShopRepository) {}

  list(): BannersList {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    return { banners: result.value.banners };
  }
}
