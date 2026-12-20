import { useEffect, useMemo } from "react";
import { useLocale } from "../../../core/i18n";
import type { PageId } from "../../../shared/domain/content";
import { useShop } from "../../../shared/state/use_shop";
import { useStorePagesRepository } from "../di/store_pages_di";
import type { StorePageState } from "./store_pages_states";
import { useStorePagesStore } from "./store_pages_store";

export function useStorePage(id: PageId): StorePageState {
  const repository = useStorePagesRepository();
  const { rtl } = useLocale();
  const { shop } = useShop();
  const setScreen = useStorePagesStore((state) => state.setScreen);
  const screen = useMemo<StorePageState>(() => {
    const answer = repository.page(id, rtl ? "ar" : "en");
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", page: answer.value }
      : { status: "error", failure: answer.error };
  }, [repository, id, rtl, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
