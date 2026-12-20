import { create } from "zustand";
import type { CatalogScope, SortOrder } from "../data/model/enums/collections";
import type { CatalogState } from "./catalog_states";

type CatalogStore = {
  scope: CatalogScope;
  search: string;
  sort: SortOrder;
  screen: CatalogState;
  setScope: (scope: CatalogScope) => void;
  setSearch: (search: string) => void;
  setSort: (sort: SortOrder) => void;
  setScreen: (screen: CatalogState) => void;
};

export const useCatalogStore = create<CatalogStore>()((set) => ({
  scope: "Home",
  search: "",
  sort: "Featured",
  screen: { status: "loading" },
  setScope: (scope) => set({ scope }),
  setSearch: (search) => set({ search }),
  setSort: (sort) => set({ sort }),
  setScreen: (screen) => set({ screen }),
}));
