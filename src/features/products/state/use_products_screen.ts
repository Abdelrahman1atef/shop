import { useEffect, useMemo } from "react";
import type { Role } from "../../../shared/domain/shop";
import { useShop } from "../../../shared/state/use_shop";
import { useProductsRepository } from "../di/products_di";
import type { ProductsState } from "./products_states";
import { useProductsStore } from "./products_store";

export function useProductsScreen(
  role: Role,
  options: { allOwners?: boolean; limit?: number; status?: string } = {},
): ProductsState {
  const repository = useProductsRepository();
  const { shop } = useShop();
  const { owner, status, query, setScreen } = useProductsStore();
  const screen = useMemo<ProductsState>(() => {
    const answer = repository.list({
      role,
      owner: options.allOwners ? "all" : owner,
      status: options.status ?? status,
      query,
      limit: options.limit,
    });
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? {
          status: "success",
          products: answer.value.products,
          total: answer.value.total,
        }
      : { status: "error", failure: answer.error };
  }, [repository, shop, role, owner, status, query, options.allOwners, options.limit, options.status]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
