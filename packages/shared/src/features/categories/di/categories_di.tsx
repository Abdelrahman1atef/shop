import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../di/shared_di";
import { CategoriesLocalDataSource } from "../data/data_source/local/categories_local_data_source";
import { CategoriesRepositoryImpl } from "../data/repo/categories_repository_impl";
import type { CategoriesRepository } from "../data/repo/categories_repository";

const CategoriesContext = createContext<CategoriesRepository | null>(null);

/**
 * `repository` is a test seam: the composition root passes nothing and the provider builds the
 * local implementation, while a test can pass a repository that answers late or fails.
 */
export function CategoriesProvider({
  children,
  repository: injected,
}: {
  children: ReactNode;
  repository?: CategoriesRepository;
}) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      injected ??
      new CategoriesRepositoryImpl(new CategoriesLocalDataSource(shop)),
    [shop, injected],
  );
  return (
    <CategoriesContext.Provider value={repository}>
      {children}
    </CategoriesContext.Provider>
  );
}

export function useCategoriesRepository(): CategoriesRepository {
  const repository = useContext(CategoriesContext);
  if (!repository) throw new Error("Missing CategoriesProvider");
  return repository;
}
