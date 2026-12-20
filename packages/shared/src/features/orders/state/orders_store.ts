import { create } from "zustand";
import type { OrderFilterState, OrdersState } from "./orders_states";

type OrdersStore = OrderFilterState & {
  screen: OrdersState;
  setHistory: (history: OrderFilterState["history"]) => void;
  setStage: (stage: OrderFilterState["stage"]) => void;
  setSearch: (search: string) => void;
  setScreen: (screen: OrdersState) => void;
};

export const useOrdersStore = create<OrdersStore>()((set) => ({
  history: "All",
  stage: "All",
  search: "",
  screen: { status: "loading" },
  setHistory: (history) => set({ history }),
  setStage: (stage) => set({ stage }),
  setSearch: (search) => set({ search }),
  setScreen: (screen) => set({ screen }),
}));
