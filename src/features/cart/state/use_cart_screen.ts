import { useEffect, useMemo } from "react";
import { useShop } from "../../../shared/state/use_shop";
import { useCartRepository } from "../di/cart_di";
import type { CartState } from "./cart_states";
import { useCartStore } from "./cart_store";

export function useCartScreen(): CartState {
  const repository = useCartRepository();
  const { shop } = useShop();
  const setScreen = useCartStore((state) => state.setScreen);
  const screen = useMemo<CartState>(() => {
    const answer = repository.lines();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? {
          status: "success",
          lines: answer.value.lines,
          quantity: answer.value.quantity,
        }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
