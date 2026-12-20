import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { ProductDetailsLocalDataSource } from "../data/data_source/local/product_details_local_data_source";
import { ProductDetailsRepositoryImpl } from "../data/repo/product_details_repository_impl";
import type { ProductDetailsRepository } from "../data/repo/product_details_repository";

const ProductDetailsContext = createContext<ProductDetailsRepository | null>(null);

export function ProductDetailsProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new ProductDetailsRepositoryImpl(new ProductDetailsLocalDataSource(shop)),
    [shop],
  );
  return (
    <ProductDetailsContext.Provider value={repository}>
      {children}
    </ProductDetailsContext.Provider>
  );
}

export function useProductDetailsRepository(): ProductDetailsRepository {
  const repository = useContext(ProductDetailsContext);
  if (!repository) throw new Error("Missing ProductDetailsProvider");
  return repository;
}
