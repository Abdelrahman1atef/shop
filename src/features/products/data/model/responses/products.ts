import type { Product, Role } from "../../../../../shared/domain/shop";

export type ProductScope = {
  role: Role;
  owner: Role | "all";
  status: string;
  query: string;
  limit?: number;
};

export type ProductList = {
  products: Product[];
  total: number;
};
