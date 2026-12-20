import { create } from "zustand";
import type { ProductDetailsState } from "./product_details_states";

type ProductDetailsStore = {
  packSize?: number;
  screen: ProductDetailsState;
  choosePack: (size?: number) => void;
  setScreen: (screen: ProductDetailsState) => void;
};

export const useProductDetailsStore = create<ProductDetailsStore>()((set) => ({
  packSize: undefined,
  screen: { status: "loading" },
  choosePack: (packSize) => set({ packSize }),
  setScreen: (screen) => set({ screen }),
}));
