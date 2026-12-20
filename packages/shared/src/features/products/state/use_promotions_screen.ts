import { useMemo } from "react";
import type { Role } from "../../../domain/shop";
import { useShop } from "../../../state/use_shop";
import { useProductsRepository } from "../di/products_di";
import type { ProductsState } from "./products_states";

/**
 * Every listing the promotions screen can price, read through the products repository without
 * the products screen's own search and paging, because this screen has its own filters and shows
 * every product a pack or an offer can be set on.
 */
export function usePromotionsScreen(role: Role): ProductsState {
  const repository = useProductsRepository();
  const { shop } = useShop();
  return useMemo<ProductsState>(() => {
    const answer = repository.list({
      role,
      owner: "all",
      status: "All",
      query: "",
    });
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? {
          status: "success",
          products: answer.value.products,
          total: answer.value.total,
        }
      : { status: "error", failure: answer.error };
  }, [repository, shop, role]);
}
