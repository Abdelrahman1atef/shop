import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { CategoriesDataSource } from "../data_source/categories_data_source";
import type { CategoriesList } from "../model/responses/categories";
import type { CategoriesRepository } from "./categories_repository";

export class CategoriesRepositoryImpl implements CategoriesRepository {
  constructor(private readonly source: CategoriesDataSource) {}

  list(): MaybeAsyncResult<CategoriesList> {
    try {
      return ok(this.source.list());
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
