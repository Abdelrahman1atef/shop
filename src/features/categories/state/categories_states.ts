import type { Failure } from "../../../core/result/failure";
import type { CatalogCategory } from "../../../shared/domain/shop";

export type CategoriesState =
  | { status: "loading" }
  | { status: "success"; categories: CatalogCategory[] }
  | { status: "error"; failure: Failure };
