import { create } from "zustand";
import type { Shop } from "../domain/shop";
import { ShopError, type Action } from "../data/shop_commands";
import { store as storage } from "../data/shop_storage";
import type { Failure } from "@shop/core/result/failure";
import { invalidateAll } from "@shop/core/query/query_client";

export type ShopScreen =
  | { status: "loading" }
  | { status: "success"; shop: Shop }
  | { status: "error"; failure: Failure };

type ShopStore = {
  screen: ShopScreen;
  /** The migration's conflict queue, for the admin's review screen. */
  migration: import("../data/migration/migrate").MigrationReport | null;
  warning: string;
  notice: { text: string; failed?: boolean };
  send: (action: Action | "reset", message?: string) => boolean;
  clear: () => void;
  sync: () => void;
};

function current(): ShopScreen {
  return { status: "success", shop: storage.snapshot() };
}

export const useShopStore = create<ShopStore>()((set, get) => ({
  screen: current(),
  migration: storage.migration(),
  warning: storage.warning(),
  notice: { text: "" },
  send(action, message = "") {
    const screen = get().screen;
    if (screen.status !== "success") return false;
    try {
      storage.send(action, screen.shop);
      set({
        screen: current(),
        migration: storage.migration(),
        warning: storage.warning(),
        notice: { text: message },
      });
      void invalidateAll();
      return true;
    } catch (error) {
      set({
        notice: {
          text:
            error instanceof ShopError
              ? error.message
              : "Check the product details.",
          failed: true,
        },
      });
      return false;
    }
  },
  clear() {
    set({ notice: { text: "" } });
  },
  sync() {
    set({ screen: current(), warning: storage.warning() });
  },
}));

storage.subscribe(() => {
  useShopStore.getState().sync();
  void invalidateAll();
});
