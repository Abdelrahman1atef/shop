import { useMemo } from "react";
import { useShop } from "../../../state/use_shop";
import { useOrdersRepository } from "../di/orders_di";
import type { OrdersPage } from "../data/data_source/orders_data_source";
import { useSupplierSession } from "../../../state/supplier_session";
import type { OrdersState } from "./orders_states";
import type { Role } from "../../../domain/shop";

/**
 * The staff order board: every order in the store, read through the orders repository. The
 * customer's own order history keeps its own screen hook and filters.
 */
export function useOrderBoardScreen(
  role: Role,
  page?: OrdersPage,
): OrdersState {
  const repository = useOrdersRepository();
  const { shop } = useShop();
  const supplier = useSupplierSession((state) => state.supplier);
  return useMemo<OrdersState>(() => {
    // Only a supplier session is scoped: the admin board is the whole store.
    const answer = repository.list({
      ...page,
      supplier: role === "supplier" ? supplier : undefined,
    });
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? {
          status: "success",
          orders: answer.value.orders,
          total: answer.value.total,
        }
      : { status: "error", failure: answer.error };
  }, [
    repository,
    shop,
    page?.limit,
    page?.offset,
    page?.history,
    page?.stage,
    page?.search,
    supplier,
    role,
  ]);
}
