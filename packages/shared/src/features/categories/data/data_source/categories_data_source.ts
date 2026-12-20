import type { CategoriesList } from "../model/responses/categories";

export interface CategoriesDataSource {
  list(): CategoriesList;
}
