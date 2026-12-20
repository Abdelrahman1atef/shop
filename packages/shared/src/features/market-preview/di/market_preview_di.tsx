import { createContext, useContext, useMemo, type ReactNode } from "react";
import { MarketPreviewLocalDataSource } from "../data/data_source/local/market_preview_local_data_source";
import { MarketPreviewRepositoryImpl } from "../data/repo/market_preview_repository_impl";
import type { MarketPreviewRepository } from "../data/repo/market_preview_repository";

const MarketPreviewContext = createContext<MarketPreviewRepository | null>(null);

export function MarketPreviewProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(
    () => new MarketPreviewRepositoryImpl(new MarketPreviewLocalDataSource()),
    [],
  );
  return (
    <MarketPreviewContext.Provider value={repository}>
      {children}
    </MarketPreviewContext.Provider>
  );
}

export function useMarketPreviewRepository(): MarketPreviewRepository {
  const repository = useContext(MarketPreviewContext);
  if (!repository) throw new Error("Missing MarketPreviewProvider");
  return repository;
}
