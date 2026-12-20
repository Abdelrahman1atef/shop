import { useMemo } from "react";
import { useShop } from "../../../state/use_shop";
import { useOrdersRepository } from "../di/orders_di";
import type { OrdersState } from "./orders_states";

/**
 * The staff order board: every order in the store, read through the orders repository. The
 * customer's own order history keeps its own screen hook and filters.
 */
export function useOrderBoardScreen(): OrdersState {
  const repository = useOrdersRepository();
  const { shop } = useShop();
  return useMemo<OrdersState>(() => {
    const answer = repository.list();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", orders: answer.value.orders }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
}
