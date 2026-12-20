import { create } from "zustand";
import type { HomePageState } from "./home_page_states";

type HomePageStore = {
  screen: HomePageState;
  setScreen: (screen: HomePageState) => void;
};

export const useHomePageStore = create<HomePageStore>()((set) => ({
  screen: { status: "loading" },
  setScreen: (screen) => set({ screen }),
}));
