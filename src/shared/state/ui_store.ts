import { create } from "zustand";

/** Shell-level panels shared by more than one feature. */
export type ShellPanel = "cart" | "categories" | "account" | null;

type UiStore = {
  panel: ShellPanel;
  open: (panel: Exclude<ShellPanel, null>) => void;
  close: () => void;
};

export const useUiStore = create<UiStore>()((set) => ({
  panel: null,
  open: (panel) => set({ panel }),
  close: () => set({ panel: null }),
}));
