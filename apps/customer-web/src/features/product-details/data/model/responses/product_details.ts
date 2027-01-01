import type { Product, Shop } from "@shop/shared/domain/shop";

export type ProductDetails = {
  product?: Product;
  related: Product[];
  /** The sellers this read named, with the terms only a product read carries. */
  suppliers?: Shop["suppliers"];
};

export type ProductSelection = Record<string, string>;
