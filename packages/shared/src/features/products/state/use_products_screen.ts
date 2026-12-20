import { useEffect, useMemo } from "react";
import type { Role } from "../../../domain/shop";
import { useShop } from "../../../state/use_shop";
import { useProductsRepository } from "../di/products_di";
import type { ProductsState } from "./products_states";
import { useProductsStore } from "./products_store";

export function useProductsScreen(
  role: Role,
  options: { allOwners?: boolean; limit?: number; status?: string; page?: number; pageSize?: number } = {},
): ProductsState {
  const repository = useProductsRepository();
  const { shop } = useShop();
  const { owner, status, query, page, setScreen } = useProductsStore();
  const screen = useMemo<ProductsState>(() => {
    const answer = repository.list({
      role,
      owner: options.allOwners ? "all" : owner,
      status: options.status ?? status,
      query,
      limit: options.limit,
      // The overview and the review queue show their own short lists, not a page of the
      // products screen, so they always start at the first row.
      offset:
        options.limit || options.status
          ? 0
          : (options.page ?? page) * (options.pageSize ?? 24),
    });
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? {
          status: "success",
          products: answer.value.products,
          total: answer.value.total,
        }
      : { status: "error", failure: answer.error };
  }, [repository, shop, role, owner, status, query, page, options.allOwners, options.limit, options.status, options.page, options.pageSize]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
