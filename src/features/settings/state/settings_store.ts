import { create } from "zustand";
import type { SettingsState } from "./settings_states";

type SettingsStore = {
  screen: SettingsState;
  setScreen: (screen: SettingsState) => void;
};

export const useSettingsStore = create<SettingsStore>()((set) => ({
  screen: { status: "loading" },
  setScreen: (screen) => set({ screen }),
}));
