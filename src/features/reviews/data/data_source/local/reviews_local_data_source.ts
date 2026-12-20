import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { ReviewsDataSource } from "../reviews_data_source";
import type { ReviewsList } from "../../model/responses/reviews";

export class ReviewsLocalDataSource implements ReviewsDataSource {
  constructor(private readonly shop: ShopRepository) {}

  list(): ReviewsList {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    return { proposals: result.value.proposals };
  }
}
