import { useEffect, useMemo } from "react";
import { useShop } from "../../../state/use_shop";
import { useOrdersRepository } from "../di/orders_di";
import type { OrdersPage } from "../data/data_source/orders_data_source";
import type { OrdersState } from "./orders_states";
import { useOrdersStore } from "./orders_store";
import { useAsyncAnswer } from "./use_async_answer";

export function useOrdersScreen(page?: OrdersPage): OrdersState {
  const repository = useOrdersRepository();
  const { shop } = useShop();
  const setScreen = useOrdersStore((state) => state.setScreen);
  const answer = useAsyncAnswer(() => repository.list(page), [
    repository,
    shop,
    page?.limit,
    page?.offset,
    page?.history,
    page?.stage,
    page?.search,
  ]);
  const screen = useMemo<OrdersState>(() => {
    if (answer === null) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", orders: answer.value.orders, total: answer.value.total }
      : { status: "error", failure: answer.error };
  }, [answer]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
