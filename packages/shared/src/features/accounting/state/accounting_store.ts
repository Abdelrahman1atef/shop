import { create } from "zustand";
import type { AccountingState } from "./accounting_states";

type AccountingStore = {
  start: string;
  end: string;
  stage: "All" | "Processing" | "Shipped" | "Delivered";
  view: "product" | "order";
  screen: AccountingState;
  setStart: (start: string) => void;
  setEnd: (end: string) => void;
  setStage: (stage: AccountingStore["stage"]) => void;
  setView: (view: AccountingStore["view"]) => void;
  setScreen: (screen: AccountingState) => void;
};

export const useAccountingStore = create<AccountingStore>()((set) => ({
  start: "",
  end: "",
  stage: "All",
  view: "product",
  screen: { status: "loading" },
  setStart: (start) => set({ start }),
  setEnd: (end) => set({ end }),
  setStage: (stage) => set({ stage }),
  setView: (view) => set({ view }),
  setScreen: (screen) => set({ screen }),
}));
