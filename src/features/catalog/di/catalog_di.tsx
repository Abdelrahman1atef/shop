import { createContext, useContext, useMemo, type ReactNode } from "react";
import { CatalogLocalDataSource } from "../data/data_source/local/catalog_local_data_source";
import { CatalogRepositoryImpl } from "../data/repo/catalog_repository_impl";
import type { CatalogRepository } from "../data/repo/catalog_repository";
import { useShopRepository } from "../../../shared/di/shared_di";

const CatalogContext = createContext<CatalogRepository | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new CatalogRepositoryImpl(new CatalogLocalDataSource(shop)),
    [shop],
  );
  return (
    <CatalogContext.Provider value={repository}>
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalogRepository(): CatalogRepository {
  const repository = useContext(CatalogContext);
  if (!repository) throw new Error("Missing CatalogProvider");
  return repository;
}
