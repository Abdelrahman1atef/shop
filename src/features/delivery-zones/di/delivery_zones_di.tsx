import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { DeliveryZonesLocalDataSource } from "../data/data_source/local/delivery_zones_local_data_source";
import { DeliveryZonesRepositoryImpl } from "../data/repo/delivery_zones_repository_impl";
import type { DeliveryZonesRepository } from "../data/repo/delivery_zones_repository";

const DeliveryZonesContext = createContext<DeliveryZonesRepository | null>(null);

export function DeliveryZonesProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new DeliveryZonesRepositoryImpl(new DeliveryZonesLocalDataSource(shop)),
    [shop],
  );
  return (
    <DeliveryZonesContext.Provider value={repository}>{children}</DeliveryZonesContext.Provider>
  );
}

export function useDeliveryZonesRepository(): DeliveryZonesRepository {
  const repository = useContext(DeliveryZonesContext);
  if (!repository) throw new Error("Missing DeliveryZonesProvider");
  return repository;
}
