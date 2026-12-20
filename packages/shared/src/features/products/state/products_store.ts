import { create } from "zustand";
import type { Role } from "../../../domain/shop";
import type { ProductFilters, ProductsState } from "./products_states";

type ProductsStore = ProductFilters & {
  page: number;
  setPage: (page: number) => void;
  screen: ProductsState;
  /** Set by the overview metric cards so the products screen keeps the status they chose. */
  preserveFilter: boolean;
  setPreserveFilter: (preserve: boolean) => void;
  setOwner: (owner: Role | "all") => void;
  setStatus: (status: string) => void;
  setQuery: (query: string) => void;
  setScreen: (screen: ProductsState) => void;
};

export const useProductsStore = create<ProductsStore>()((set) => ({
  owner: "all",
  status: "All",
  query: "",
  page: 0,
  setPage: (page) => set({ page }),
  screen: { status: "loading" },
  preserveFilter: false,
  setPreserveFilter: (preserveFilter) => set({ preserveFilter }),
  setOwner: (owner) => set({ owner, page: 0 }),
  setStatus: (status) => set({ status, page: 0 }),
  setQuery: (query) => set({ query, page: 0 }),
  setScreen: (screen) => set({ screen }),
}));
