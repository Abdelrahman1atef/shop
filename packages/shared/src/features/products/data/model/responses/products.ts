import type { Product, Role } from "../../../../../domain/shop";

export type ProductScope = {
  role: Role;
  owner: Role | "all";
  status: string;
  query: string;
  limit?: number;
  /** Where the page starts. Without it the caller gets the first `limit` rows. */
  offset?: number;
};

export type ProductList = {
  products: Product[];
  total: number;
};
