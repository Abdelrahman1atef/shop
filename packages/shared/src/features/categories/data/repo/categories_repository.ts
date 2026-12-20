import type { MaybeAsyncResult } from "@shop/core/result/result";
import type { CategoriesList } from "../model/responses/categories";

export interface CategoriesRepository {
  list(): MaybeAsyncResult<CategoriesList>;
}
