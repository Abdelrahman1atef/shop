import { useStore } from "zustand";
import { createContext, useContext } from "react";
import type { StoreApi } from "zustand/vanilla";
import type { MarketPreviewState } from "./market_preview_store";

export const MarketPreviewContext =
  createContext<StoreApi<MarketPreviewState> | null>(null);

export function useMarket() {
  const store = useContext(MarketPreviewContext);
  if (!store) throw new Error("Missing marketplace preview provider");
  const data = useStore(store, (state) => state.data);
  const page = useStore(store, (state) => state.page);
  const param = useStore(store, (state) => state.param);
  const update = useStore(store, (state) => state.update);
  return { data, page, param, update };
}

export function useMarketStore() {
  const store = useContext(MarketPreviewContext);
  if (!store) throw new Error("Missing marketplace preview provider");
  return store;
}
