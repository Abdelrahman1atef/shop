import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { ProductsLocalDataSource } from "../data/data_source/local/products_local_data_source";
import { ProductsRepositoryImpl } from "../data/repo/products_repository_impl";
import type { ProductsRepository } from "../data/repo/products_repository";

const ProductsContext = createContext<ProductsRepository | null>(null);

export function ProductsProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new ProductsRepositoryImpl(new ProductsLocalDataSource(shop)),
    [shop],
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
