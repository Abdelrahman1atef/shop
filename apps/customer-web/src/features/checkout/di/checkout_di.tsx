import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "@shop/shared/di/shared_di";
import { catalogSource } from "@shop/shared/state/catalog";
import { CheckoutLocalDataSource } from "../data/data_source/local/checkout_local_data_source";
import { CheckoutRemoteDataSource } from "../data/data_source/remote/checkout_remote_data_source";
import { CheckoutRepositoryImpl } from "../data/repo/checkout_repository_impl";
import type { CheckoutRepository } from "../data/repo/checkout_repository";

const CheckoutContext = createContext<CheckoutRepository | null>(null);

/**
 * Checkout's source, switched with the catalogue: an order placed in a store that sells the
 * API's listings is placed on the API, and one placed in the demo store stays there.
 */
export function CheckoutProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      new CheckoutRepositoryImpl(
        catalogSource() === "demo"
          ? new CheckoutLocalDataSource(shop)
          : new CheckoutRemoteDataSource(),
      ),
    [shop],
  );
  return (
    <CheckoutContext.Provider value={repository}>
      {children}
    </CheckoutContext.Provider>
  );
}

export function useCheckoutRepository(): CheckoutRepository {
  const repository = useContext(CheckoutContext);
  if (!repository) throw new Error("Missing CheckoutProvider");
  return repository;
}
