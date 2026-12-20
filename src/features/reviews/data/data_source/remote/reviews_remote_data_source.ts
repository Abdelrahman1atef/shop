import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { ReviewsDataSource } from "../reviews_data_source";
import type { ReviewsList } from "../../model/responses/reviews";
import { reviewsEndpoints } from "./endpoints";

/** Network implementation; the local demo store is active in this build. */
export class ReviewsRemoteDataSource implements ReviewsDataSource {
  constructor(private readonly api: ApiConsumer) {}

  list(): ReviewsList {
    void this.api.get(Object.values(reviewsEndpoints)[0] as string, z.unknown());
    throw new Error("reviews API is not configured in this build.");
  }
}
