import { create } from "zustand";
import type { CatalogScope, SortOrder } from "../data/model/enums/collections";
import type { CatalogState } from "./catalog_states";

type CatalogStore = {
  scope: CatalogScope;
  search: string;
  sort: SortOrder;
  page: number;
  screen: CatalogState;
  setScope: (scope: CatalogScope) => void;
  setSearch: (search: string) => void;
  setSort: (sort: SortOrder) => void;
  setPage: (page: number) => void;
  setScreen: (screen: CatalogState) => void;
};

export const useCatalogStore = create<CatalogStore>()((set) => ({
  scope: "Home",
  search: "",
  sort: "Featured",
  page: 0,
  screen: { status: "loading" },
  setScope: (scope) => set({ scope, page: 0 }),
  setSearch: (search) => set({ search, page: 0 }),
  setSort: (sort) => set({ sort, page: 0 }),
  setPage: (page) => set({ page }),
  setScreen: (screen) => set({ screen }),
}));
