import { useEffect, useMemo } from "react";
import { useShop } from "../../../state/use_shop";
import { useOrdersRepository } from "../di/orders_di";
import type { OrdersPage } from "../data/data_source/orders_data_source";
import type { OrdersState } from "./orders_states";
import { useOrdersStore } from "./orders_store";

export function useOrdersScreen(page?: OrdersPage): OrdersState {
  const repository = useOrdersRepository();
  const { shop } = useShop();
  const setScreen = useOrdersStore((state) => state.setScreen);
  const screen = useMemo<OrdersState>(() => {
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
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
