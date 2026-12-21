import type { HomeSection } from "@shop/shared/domain/home";
import type { CatalogCategory, Product } from "@shop/shared/domain/shop";

/** What the home page screen needs: the rows, and what a row can pick into itself. */
export type HomePageList = {
  sections: HomeSection[];
  categories: CatalogCategory[];
  /** Only the fields a picker shows, so the screen does not carry 5,000 full listings. */
  products: Pick<Product, "id" | "name" | "ar" | "status">[];
};
