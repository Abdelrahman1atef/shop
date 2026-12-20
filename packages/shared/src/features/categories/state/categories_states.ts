import type { Failure } from "@shop/core/result/failure";
import type { CatalogCategory } from "../../../domain/shop";

export type CategoriesState =
  | { status: "loading" }
  | { status: "success"; categories: CatalogCategory[] }
  | { status: "error"; failure: Failure };
