import { createContext, useContext, useMemo, type ReactNode } from "react";
import { CatalogLocalDataSource } from "../data/data_source/local/catalog_local_data_source";
import { CatalogRemoteDataSource } from "../data/data_source/remote/catalog_remote_data_source";
import { CatalogRepositoryImpl } from "../data/repo/catalog_repository_impl";
import type { CatalogRepository } from "../data/repo/catalog_repository";
import { useShopRepository } from "@shop/shared/di/shared_di";
import { catalogSource } from "@shop/shared/state/catalog";

const CatalogContext = createContext<CatalogRepository | null>(null);

/**
 * The catalog's source. The storefront reads the API; the demo dataset is kept for local work
 * behind `VITE_CATALOG_SOURCE=demo`, because it is the only place the screens' richer data (packs,
 * option groups, generated sellers) still exists and it is what the UI tests run against.
 */
export function CatalogProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      new CatalogRepositoryImpl(
        catalogSource() === "demo"
          ? new CatalogLocalDataSource(shop)
          : new CatalogRemoteDataSource(),
      ),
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
