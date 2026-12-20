import { useEffect, useMemo } from "react";
import { useShop } from "../../../shared/state/use_shop";
import { useCategoriesRepository } from "../di/categories_di";
import type { CategoriesState } from "./categories_states";
import { useCategoriesStore } from "./categories_store";

export function useCategoriesScreen(): CategoriesState {
  const repository = useCategoriesRepository();
  const { shop } = useShop();
  const setScreen = useCategoriesStore((state) => state.setScreen);
  const screen = useMemo<CategoriesState>(() => {
    const answer = repository.list();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", categories: answer.value.categories }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
