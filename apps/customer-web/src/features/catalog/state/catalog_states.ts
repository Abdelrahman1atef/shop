import type { Failure } from "@shop/core/result/failure";
import type { Product } from "@shop/shared/domain/shop";

/** One state per case, the same shape the Flutter cubit uses. */
export type CatalogState =
  | { status: "loading" }
  | { status: "success"; products: Product[]; total: number }
  | { status: "error"; failure: Failure };

export function toCatalogState(
  result: import("@shop/core/result/result").Result<
    import("../data/model/responses/catalog_products").CatalogProducts,
    Failure
  >,
): CatalogState {
  return result.isOk()
    ? {
        status: "success",
        products: result.value.products,
        total: result.value.total,
      }
    : { status: "error", failure: result.error };
}
