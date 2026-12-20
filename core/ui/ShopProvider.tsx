import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  useEffect,
  type ReactNode,
} from "react";
import { store } from "../data/store";
import type { Shop } from "../domain/shop";
import { ShopError, type Action } from "../application/commands";
import { useLocale } from "./locale";
import "./base.css";

type Context = {
  shop: Shop;
  send: (action: Action | "reset", message?: string) => boolean;
  error: string;
  clear: () => void;
};
const context = createContext<Context | null>(null);
export function useShop() {
  const value = useContext(context);
  if (!value) throw Error("Missing ShopProvider");
  return value;
}
export function ShopProvider({ children }: { children: ReactNode }) {
  const shop = useSyncExternalStore(store.subscribe, store.snapshot);
  const [notice, show] = useState<{ text: string; failed?: boolean }>({
    text: "",
  });
  const { t } = useLocale();
  const clear = () => show({ text: "" });
  useEffect(() => {
    if (!notice.text || notice.failed) return;
    const timer = setTimeout(clear, 2600);
    return () => clearTimeout(timer);
  }, [notice]);
  const send: Context["send"] = (action, message = "") => {
    try {
      store.send(action, shop);
      show({ text: message });
      return true;
    } catch (e) {
      show({
        text: e instanceof ShopError ? e.message : "Check the product details.",
        failed: true,
      });
      return false;
    }
  };
  return (
    <context.Provider
      value={{ shop, send, error: notice.failed ? t(notice.text) : "", clear }}
    >
      {store.warning() && (
        <div role="alert" className="warning">
          {t(store.warning())}
        </div>
      )}
      {children}
      {notice.text && (
        <button
          className="toast"
          role={notice.failed ? "alert" : "status"}
          onClick={clear}
        >
          {t(notice.text)}
        </button>
      )}
    </context.Provider>
  );
}
