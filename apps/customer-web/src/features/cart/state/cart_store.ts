import { create } from "zustand";
import type { CartState } from "./cart_states";

type CartStore = {
  screen: CartState;
  setScreen: (screen: CartState) => void;
};

export const useCartStore = create<CartStore>()((set) => ({
  screen: { status: "loading" },
  setScreen: (screen) => set({ screen }),
}));
