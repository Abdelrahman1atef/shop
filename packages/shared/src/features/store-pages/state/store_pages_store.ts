import { create } from "zustand";
import type { StorePageState } from "./store_pages_states";

type StorePagesStore = {
  screen: StorePageState;
  setScreen: (screen: StorePageState) => void;
};

export const useStorePagesStore = create<StorePagesStore>()((set) => ({
  screen: { status: "loading" },
  setScreen: (screen) => set({ screen }),
}));
