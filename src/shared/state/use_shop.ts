import { useLocale } from "../../core/i18n";
import type { Shop } from "../domain/shop";
import type { Action } from "../data/shop_commands";
import { useShopStore } from "./shop_store";

export type ShopSession = {
  shop: Shop;
  send: (action: Action | "reset", message?: string) => boolean;
  error: string;
  clear: () => void;
};

/** The app-wide shop session. Feature stores build on the same snapshot. */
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
      failure ? failure.message : "The shop session is still loading.",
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
