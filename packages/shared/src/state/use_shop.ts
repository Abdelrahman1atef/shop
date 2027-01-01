import { useLocale } from "@shop/core/i18n";
import type { Shop } from "../domain/shop";
import type { Action } from "../data/shop_commands";
import { useShopStore, type ShopScreen } from "./shop_store";
import { store } from "../data/shop_storage";

export type ShopSession = {
  shop: Shop;
  send: (action: Action | "reset", message?: string) => boolean;
  error: string;
  clear: () => void;
};

/** The raw session state, for the root gate that renders before the shop exists. */
export function useShopScreen(): ShopScreen {
  return useShopStore((state) => state.screen);
}

/**
 * The app-wide shop session. Feature stores build on the same snapshot.
 *
 * Screens render inside `ShopGate`, which renders its own loading and error case
 * first, so this throw is an invariant rather than a state a person can reach.
 */
export function useShop(): ShopSession {
  const { t } = useLocale();
  const shop = useShopStore((state) =>
    state.screen.status === "success" ? state.screen.shop : undefined,
  );
  const send = useShopStore((state) => state.send);
  const clear = useShopStore((state) => state.clear);
  const notice = useShopStore((state) => state.notice);
  const failure = useShopStore((state) =>
    state.screen.status === "error" ? state.screen.failure : undefined,
  );
  if (!shop) {
    throw new Error(
      failure
        ? failure.message
        : "useShop() rendered before the shop session was ready. Mount the app tree inside ShopGate.",
    );
  }
  return {
    shop,
    send,
    error: notice.failed ? t(notice.text) : "",
    clear,
  };
}

export function useShopWarning() {
  return useShopStore((state) => state.warning);
}

export function useShopNotice() {
  return useShopStore((state) => state.notice);
}

/**
 * The stored session snapshot, for a view that reads one record through a repository instead of
 * a list through a screen hook. Subscribing re-renders the view when the session changes.
 */
export function useShopSnapshot(): Shop | undefined {
  return useShopStore((state) =>
    state.screen.status === "success" ? state.screen.shop : undefined,
  );
}

/**
 * Re-reads the stored session. The retry a screen offers when a read fails,
 * without every screen reaching into the store itself.
 */
export function useShopReload() {
  return useShopStore((state) => state.sync);
}

/** The migration's review queue: every record it could not decide on its own. */
export function useMigrationConflicts() {
  return useShopStore((state) => state.migration);
}

/**
 * Whether a stored snapshot could not be read, and whether the damaged copy was kept. Recovery
 * is manual, so the admin settings screen shows this next to the conflict queue.
 */
export function useDamagedSnapshot() {
  return useShopStore((state) => state.damaged);
}

/**
 * The retry a store that could not open offers. It runs the boot again rather than reloading the
 * page, so an API blip costs a request instead of a lost screen.
 */
export function retryShop(): void {
  store.retry();
}
