import type { Failure } from "@shop/core/result/failure";
import type { Product, Role } from "../../../domain/shop";

export type ProductsState =
  | { status: "loading" }
  | { status: "success"; products: Product[]; total: number }
  | { status: "error"; failure: Failure };

export type ProductFilters = {
  owner: Role | "all";
  status: string;
  query: string;
};
