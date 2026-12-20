import { create } from "zustand";
import type { HomeState } from "./home_states";

type HomeStore = {
  screen: HomeState;
  banner: string | null;
  chooseBanner: (id: string) => void;
  setScreen: (screen: HomeState) => void;
};

export const useHomeStore = create<HomeStore>()((set) => ({
  screen: { status: "loading" },
  banner:
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("banner"),
  chooseBanner: (banner) => set({ banner }),
  setScreen: (screen) => set({ screen }),
}));
