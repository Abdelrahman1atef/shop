import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useLocale } from "@shop/core/i18n";
import { useShopRepository } from "@shop/shared/di/shared_di";
import { catalogSource } from "@shop/shared/state/catalog";
import { ProductDetailsLocalDataSource } from "../data/data_source/local/product_details_local_data_source";
import { ProductDetailsRemoteDataSource } from "../data/data_source/remote/product_details_remote_data_source";
import { ProductDetailsRepositoryImpl } from "../data/repo/product_details_repository_impl";
import type { ProductDetailsRepository } from "../data/repo/product_details_repository";

const ProductDetailsContext = createContext<ProductDetailsRepository | null>(null);

/**
 * The product page's source, switched with the catalog: the API's product read, or the demo
 * dataset under `VITE_CATALOG_SOURCE=demo`.
 */
export function ProductDetailsProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const { language } = useLocale();
  const repository = useMemo(
    () =>
      new ProductDetailsRepositoryImpl(
        catalogSource() === "demo"
          ? new ProductDetailsLocalDataSource(shop)
          : new ProductDetailsRemoteDataSource(() => language),
      ),
    [shop, language],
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
