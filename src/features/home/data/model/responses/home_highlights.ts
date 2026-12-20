import type {
  Banner,
  CatalogCategory,
  Product,
  Shop,
} from "../../../../../shared/domain/shop";

export type HomeHighlights = {
  banners: Banner[];
  categories: CatalogCategory[];
  bestSellers: Product[];
  pages: Shop["pages"];
};
