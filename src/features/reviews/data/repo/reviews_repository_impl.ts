import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { ReviewsDataSource } from "../data_source/reviews_data_source";
import type { ReviewsList } from "../model/responses/reviews";
import type { ReviewsRepository } from "./reviews_repository";

export class ReviewsRepositoryImpl implements ReviewsRepository {
  constructor(private readonly source: ReviewsDataSource) {}

  list(): MaybeAsyncResult<ReviewsList> {
    try {
      return ok(this.source.list());
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
