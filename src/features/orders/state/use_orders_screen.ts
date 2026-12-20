import { useEffect, useMemo } from "react";
import { useShop } from "../../../shared/state/use_shop";
import { useOrdersRepository } from "../di/orders_di";
import type { OrdersState } from "./orders_states";
import { useOrdersStore } from "./orders_store";

export function useOrdersScreen(): OrdersState {
  const repository = useOrdersRepository();
  const { shop } = useShop();
  const setScreen = useOrdersStore((state) => state.setScreen);
  const screen = useMemo<OrdersState>(() => {
    const answer = repository.list();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", orders: answer.value.orders }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
