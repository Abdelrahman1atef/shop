import type { ReviewsList } from "../model/responses/reviews";

export interface ReviewsDataSource {
  list(): ReviewsList;
}
