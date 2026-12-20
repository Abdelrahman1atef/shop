import { useEffect, useMemo } from "react";
import { useShop } from "../../../shared/state/use_shop";
import { useBannersRepository } from "../di/banners_di";
import type { BannersState } from "./banners_states";
import { useBannersStore } from "./banners_store";

export function useBannersScreen(): BannersState {
  const repository = useBannersRepository();
  const { shop } = useShop();
  const setScreen = useBannersStore((state) => state.setScreen);
  const screen = useMemo<BannersState>(() => {
    const answer = repository.list();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", banners: answer.value.banners }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
