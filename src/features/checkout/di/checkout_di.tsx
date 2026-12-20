import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { CheckoutLocalDataSource } from "../data/data_source/local/checkout_local_data_source";
import { CheckoutRepositoryImpl } from "../data/repo/checkout_repository_impl";
import type { CheckoutRepository } from "../data/repo/checkout_repository";

const CheckoutContext = createContext<CheckoutRepository | null>(null);

export function CheckoutProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new CheckoutRepositoryImpl(new CheckoutLocalDataSource(shop)),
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
