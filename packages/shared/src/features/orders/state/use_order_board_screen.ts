import { useMemo } from "react";
import { useShop } from "../../../state/use_shop";
import { useOrdersRepository } from "../di/orders_di";
import type { OrdersPage } from "../data/data_source/orders_data_source";
import type { OrdersState } from "./orders_states";

/**
 * The staff order board: every order in the store, read through the orders repository. The
 * customer's own order history keeps its own screen hook and filters.
 */
export function useOrderBoardScreen(page?: OrdersPage): OrdersState {
  const repository = useOrdersRepository();
  const { shop } = useShop();
  return useMemo<OrdersState>(() => {
    const answer = repository.list(page);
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
  ]);
}
