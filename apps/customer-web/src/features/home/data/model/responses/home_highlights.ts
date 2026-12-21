import type {
  Banner,
  CatalogCategory,
  Product,
  Shop,
} from "@shop/shared/domain/shop";

export type HomeHighlights = {
  /** The rows the admin composed: order, visibility, headings, sizes and picks. */
  home: Shop["home"];
  banners: Banner[];
  categories: CatalogCategory[];
  bestSellers: Product[];
  pages: Shop["pages"];
};
