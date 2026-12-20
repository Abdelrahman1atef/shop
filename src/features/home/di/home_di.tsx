import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { HomeLocalDataSource } from "../data/data_source/local/home_local_data_source";
import { HomeRepositoryImpl } from "../data/repo/home_repository_impl";
import type { HomeRepository } from "../data/repo/home_repository";

const HomeContext = createContext<HomeRepository | null>(null);

export function HomeProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new HomeRepositoryImpl(new HomeLocalDataSource(shop)),
    [shop],
  );
  return <HomeContext.Provider value={repository}>{children}</HomeContext.Provider>;
}

export function useHomeRepository(): HomeRepository {
  const repository = useContext(HomeContext);
  if (!repository) throw new Error("Missing HomeProvider");
  return repository;
}
