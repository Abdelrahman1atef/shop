import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../di/shared_di";
import { ProductsLocalDataSource } from "../data/data_source/local/products_local_data_source";
import { ProductsRepositoryImpl } from "../data/repo/products_repository_impl";
import type { ProductsRepository } from "../data/repo/products_repository";

const ProductsContext = createContext<ProductsRepository | null>(null);

/**
 * `repository` is a test seam: the composition root passes nothing and the provider builds the
 * local implementation, while a test can pass a repository that answers late or fails.
 */
export function ProductsProvider({
  children,
  repository: injected,
}: {
  children: ReactNode;
  repository?: ProductsRepository;
}) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      injected ?? new ProductsRepositoryImpl(new ProductsLocalDataSource(shop)),
    [shop, injected],
  );
  return (
    <ProductsContext.Provider value={repository}>
      {children}
    </ProductsContext.Provider>
  );
}

export function useProductsRepository(): ProductsRepository {
  const repository = useContext(ProductsContext);
  if (!repository) throw new Error("Missing ProductsProvider");
  return repository;
}
