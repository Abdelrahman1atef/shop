import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { StorePagesLocalDataSource } from "../data/data_source/local/store_pages_local_data_source";
import { StorePagesRepositoryImpl } from "../data/repo/store_pages_repository_impl";
import type { StorePagesRepository } from "../data/repo/store_pages_repository";

const StorePagesContext = createContext<StorePagesRepository | null>(null);

export function StorePagesProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new StorePagesRepositoryImpl(new StorePagesLocalDataSource(shop)),
    [shop],
  );
  return (
    <StorePagesContext.Provider value={repository}>
      {children}
    </StorePagesContext.Provider>
  );
}

export function useStorePagesRepository(): StorePagesRepository {
  const repository = useContext(StorePagesContext);
  if (!repository) throw new Error("Missing StorePagesProvider");
  return repository;
}
