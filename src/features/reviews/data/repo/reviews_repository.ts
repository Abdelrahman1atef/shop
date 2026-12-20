import type { MaybeAsyncResult } from "../../../../core/result/result";
import type { ReviewsList } from "../model/responses/reviews";

export interface ReviewsRepository {
  list(): MaybeAsyncResult<ReviewsList>;
}
