import type { Failure } from "@shop/core/result/failure";
import type { HomeSection } from "@shop/shared/domain/home";
import type { CatalogCategory, Product } from "@shop/shared/domain/shop";

export type HomePageState =
  | { status: "loading" }
  | {
      status: "success";
      sections: HomeSection[];
      categories: CatalogCategory[];
      products: Pick<Product, "id" | "name" | "ar" | "status">[];
    }
  | { status: "error"; failure: Failure };
