import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../di/shared_di";
import { OrdersLocalDataSource } from "../data/data_source/local/orders_local_data_source";
import { OrdersRemoteDataSource } from "../data/data_source/remote/orders_remote_data_source";
import { catalogSource } from "../../../state/catalog";
import { OrdersRepositoryImpl } from "../data/repo/orders_repository_impl";
import type { OrdersRepository } from "../data/repo/orders_repository";

const OrdersContext = createContext<OrdersRepository | null>(null);

/**
 * `repository` is a test seam: the composition root passes nothing and the provider builds the
 * local implementation, while a test can pass a repository that answers late or fails.
 */
export function OrdersProvider({
  children,
  repository: injected,
}: {
  children: ReactNode;
  repository?: OrdersRepository;
}) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      injected ??
      new OrdersRepositoryImpl(
        // The orders a buyer sees are the ones the shop holds: the API's when the storefront
        // reads the API, the demo store's when it does not.
        catalogSource() === "demo"
          ? new OrdersLocalDataSource(shop)
          : new OrdersRemoteDataSource(),
      ),
    [shop, injected],
  );
  return (
    <OrdersContext.Provider value={repository}>
      {children}
    </OrdersContext.Provider>
  );
}

export function useOrdersRepository(): OrdersRepository {
  const repository = useContext(OrdersContext);
  if (!repository) throw new Error("Missing OrdersProvider");
  return repository;
}
