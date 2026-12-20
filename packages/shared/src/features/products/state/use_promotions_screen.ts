import { useMemo } from "react";
import type { Role } from "../../../domain/shop";
import { useShop } from "../../../state/use_shop";
import { useProductsRepository } from "../di/products_di";
import type { ListingFilter } from "../data/model/responses/products";
import type { ProductsState } from "./products_states";
import { useSupplierSession } from "../../../state/supplier_session";

/**
 * The packages screen's page of listings, read through the products repository with the pack or
 * offer filter applied there, so the page and the total describe the same set.
 */
export function usePromotionsScreen(
  role: Role,
  scope: { listing?: ListingFilter; query?: string; limit?: number; offset?: number } = {},
): ProductsState {
  const repository = useProductsRepository();
  const { shop } = useShop();
  const supplier = useSupplierSession((state) => state.supplier);
  return useMemo<ProductsState>(() => {
    const answer = repository.list({
      role,
      owner: "all",
      status: "All",
      query: scope.query ?? "",
      supplier,
      listing: scope.listing ?? "all",
      limit: scope.limit,
      offset: scope.offset,
    });
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? {
          status: "success",
          products: answer.value.products,
          total: answer.value.total,
        }
      : { status: "error", failure: answer.error };
  }, [
    repository,
    shop,
    role,
    scope.listing,
    scope.query,
    scope.limit,
    scope.offset,
    supplier,
  ]);
}

/** The count behind each of the screen's tabs, taken from the same data layer. */
export function usePromotionsCounts(role: Role): Record<ListingFilter, number> {
  const repository = useProductsRepository();
  const { shop } = useShop();
  const supplier = useSupplierSession((state) => state.supplier);
  return useMemo(() => {
    const count = (listing: ListingFilter) => {
      const answer = repository.list({
        role,
        owner: "all",
        status: "All",
        query: "",
        listing,
        supplier,
        limit: 1,
      });
      return answer instanceof Promise || answer.isErr() ? 0 : answer.value.total;
    };
    return { all: count("all"), packages: count("packages"), offers: count("offers") };
  }, [repository, shop, role, supplier]);
}
