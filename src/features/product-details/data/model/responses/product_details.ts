import type { Product } from "../../../../../shared/domain/shop";

export type ProductDetails = {
  product?: Product;
  related: Product[];
};

export type ProductSelection = Record<string, string>;
