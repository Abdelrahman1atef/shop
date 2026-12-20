import { create } from "zustand";
import type { Role } from "../../../shared/domain/shop";
import type { ProductFilters, ProductsState } from "./products_states";

type ProductsStore = ProductFilters & {
  screen: ProductsState;
  setOwner: (owner: Role | "all") => void;
  setStatus: (status: string) => void;
  setQuery: (query: string) => void;
  setScreen: (screen: ProductsState) => void;
};

export const useProductsStore = create<ProductsStore>()((set) => ({
  owner: "all",
  status: "All",
  query: "",
  screen: { status: "loading" },
  setOwner: (owner) => set({ owner }),
  setStatus: (status) => set({ status }),
  setQuery: (query) => set({ query }),
  setScreen: (screen) => set({ screen }),
}));
