import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { HomeDataSource } from "../data_source/home_data_source";
import type { HomeHighlights } from "../model/responses/home_highlights";
import type { HomeRepository } from "./home_repository";

export class HomeRepositoryImpl implements HomeRepository {
  constructor(private readonly source: HomeDataSource) {}

  highlights(): MaybeAsyncResult<HomeHighlights> {
    try {
      return ok(this.source.highlights());
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
