import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "@shop/shared/di/shared_di";
import { DeliveryZonesLocalDataSource } from "../data/data_source/local/delivery_zones_local_data_source";
import { DeliveryZonesRepositoryImpl } from "../data/repo/delivery_zones_repository_impl";
import type { DeliveryZonesRepository } from "../data/repo/delivery_zones_repository";

const DeliveryZonesContext = createContext<DeliveryZonesRepository | null>(
  null,
);

/**
 * `repository` is a test seam: the composition root passes nothing and the provider builds the
 * local implementation, while a test can pass a repository that answers late or fails.
 */
export function DeliveryZonesProvider({
  children,
  repository: injected,
}: {
  children: ReactNode;
  repository?: DeliveryZonesRepository;
}) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      injected ??
      new DeliveryZonesRepositoryImpl(new DeliveryZonesLocalDataSource(shop)),
    [shop, injected],
  );
  return (
    <DeliveryZonesContext.Provider value={repository}>
      {children}
    </DeliveryZonesContext.Provider>
  );
}

export function useDeliveryZonesRepository(): DeliveryZonesRepository {
  const repository = useContext(DeliveryZonesContext);
  if (!repository) throw new Error("Missing DeliveryZonesProvider");
  return repository;
}
