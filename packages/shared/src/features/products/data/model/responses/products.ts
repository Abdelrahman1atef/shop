import type { Product, Role } from "../../../../../domain/shop";
import type { SupplierId } from "../../../../../domain/suppliers";

/** Which listings a scope is asking for: everything, only packs, or only discounted offers. */
export type ListingFilter = "all" | "packages" | "offers";

export type ProductScope = {
  role: Role;
  owner: Role | "all";
  status: string;
  query: string;
  /** The session supplier, so a supplier's reads are its own without a constant. */
  supplier?: SupplierId;
  listing?: ListingFilter;
  limit?: number;
  /** Where the page starts. Without it the caller gets the first `limit` rows. */
  offset?: number;
};

export type ProductList = {
  products: Product[];
  total: number;
};
