import { create } from "zustand";
import type { BannersState } from "./banners_states";

type BannersStore = {
  screen: BannersState;
  setScreen: (screen: BannersState) => void;
};

export const useBannersStore = create<BannersStore>()((set) => ({
  screen: { status: "loading" },
  setScreen: (screen) => set({ screen }),
}));
