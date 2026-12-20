import { useEffect, useMemo } from "react";
import { useShop } from "../../../shared/state/use_shop";
import { useHomeRepository } from "../di/home_di";
import type { HomeState } from "./home_states";
import { useHomeStore } from "./home_store";

export function useHomeScreen(): HomeState {
  const repository = useHomeRepository();
  const { shop } = useShop();
  const setScreen = useHomeStore((state) => state.setScreen);
  const screen = useMemo<HomeState>(() => {
    const answer = repository.highlights();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", highlights: answer.value }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
