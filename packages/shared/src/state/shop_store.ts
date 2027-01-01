import { create } from "zustand";
// Installs the generated demo marketplace before the store reads its snapshot.
import "../data/demo/boot";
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
  /** "kept" or "lost" when the stored snapshot could not be read, so the admin can see it. */
  damaged: "kept" | "lost" | null;
  warning: string;
  notice: { text: string; failed?: boolean };
  send: (action: Action | "reset", message?: string) => boolean;
  clear: () => void;
  sync: () => void;
};

/**
 * The screen for the snapshot as it stands. Until the stored snapshot is in memory the samples
 * are the only thing there is, and showing them reads as data loss on a seeded store, so the
 * session stays loading instead.
 */
function current(): ShopScreen {
  const problem = storage.failure();
  if (problem) return { status: "error", failure: problem };
  return storage.ready()
    ? { status: "success", shop: storage.snapshot() }
    : { status: "loading" };
}

export const useShopStore = create<ShopStore>()((set, get) => ({
  screen: current(),
  migration: storage.migration(),
  damaged: storage.damaged(),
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
        damaged: storage.damaged(),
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
    set({
      screen: current(),
      damaged: storage.damaged(),
      warning: storage.warning(),
    });
  },
}));

storage.subscribe(() => {
  useShopStore.getState().sync();
  void invalidateAll();
});
