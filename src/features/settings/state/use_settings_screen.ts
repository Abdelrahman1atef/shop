import { useEffect, useMemo } from "react";
import { useShop } from "../../../shared/state/use_shop";
import { useSettingsRepository } from "../di/settings_di";
import type { SettingsState } from "./settings_states";
import { useSettingsStore } from "./settings_store";

export function useSettingsScreen(): SettingsState {
  const repository = useSettingsRepository();
  const { shop } = useShop();
  const setScreen = useSettingsStore((state) => state.setScreen);
  const screen = useMemo<SettingsState>(() => {
    const answer = repository.read();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", settings: answer.value }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
