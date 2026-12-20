import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { OrdersLocalDataSource } from "../data/data_source/local/orders_local_data_source";
import { OrdersRepositoryImpl } from "../data/repo/orders_repository_impl";
import type { OrdersRepository } from "../data/repo/orders_repository";

const OrdersContext = createContext<OrdersRepository | null>(null);

export function OrdersProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new OrdersRepositoryImpl(new OrdersLocalDataSource(shop)),
    [shop],
  );
  return (
    <OrdersContext.Provider value={repository}>{children}</OrdersContext.Provider>
  );
}

export function useOrdersRepository(): OrdersRepository {
  const repository = useContext(OrdersContext);
  if (!repository) throw new Error("Missing OrdersProvider");
  return repository;
}
