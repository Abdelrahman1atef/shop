import { useEffect, useMemo } from "react";
import type { Role } from "../../../domain/shop";
import { useShop } from "../../../state/use_shop";
import { useProductsRepository } from "../di/products_di";
import type { ProductsState } from "./products_states";
import { useProductsStore } from "./products_store";
import { useSupplierSession } from "../../../state/supplier_session";

export function useProductsScreen(
  role: Role,
  options: { allOwners?: boolean; limit?: number; status?: string; page?: number; pageSize?: number } = {},
): ProductsState {
  const repository = useProductsRepository();
  const { shop } = useShop();
  const { owner, status, query, page, setScreen } = useProductsStore();
  const pageSize = options.pageSize ?? 25;
  const supplier = useSupplierSession((state) => state.supplier);
  const screen = useMemo<ProductsState>(() => {
    const answer = repository.list({
      role,
      owner: options.allOwners ? "all" : owner,
      supplier,
      status: options.status ?? status,
      query,
      // A short list (the overview's six rows) asks for its own limit and starts at the first
      // row; every other list takes one page and the offset for the page it is on, whether or
      // not it is pinned to one status.
      limit: options.limit ?? pageSize,
      offset: options.limit ? 0 : (options.page ?? page) * pageSize,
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
    owner,
    status,
    query,
    page,
    pageSize,
    options.allOwners,
    options.limit,
    options.status,
    options.page,
    supplier,
  ]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
