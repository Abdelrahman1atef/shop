import { create } from "zustand";
import type { CategoriesState } from "./categories_states";

type CategoriesStore = {
  screen: CategoriesState;
  setScreen: (screen: CategoriesState) => void;
};

export const useCategoriesStore = create<CategoriesStore>()((set) => ({
  screen: { status: "loading" },
  setScreen: (screen) => set({ screen }),
}));
