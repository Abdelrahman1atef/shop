import { useEffect, useMemo } from "react";
import { useShop } from "@shop/shared/state/use_shop";
import { useHomePageRepository } from "../di/home_page_di";
import type { HomePageState } from "./home_page_states";
import { useHomePageStore } from "./home_page_store";

export function useHomePageScreen(): HomePageState {
  const repository = useHomePageRepository();
  const { shop } = useShop();
  const setScreen = useHomePageStore((state) => state.setScreen);
  const screen = useMemo<HomePageState>(() => {
    const answer = repository.list();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? {
          status: "success",
          sections: answer.value.sections,
          categories: answer.value.categories,
          products: answer.value.products,
        }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
