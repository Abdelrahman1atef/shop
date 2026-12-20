import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { BannersLocalDataSource } from "../data/data_source/local/banners_local_data_source";
import { BannersRepositoryImpl } from "../data/repo/banners_repository_impl";
import type { BannersRepository } from "../data/repo/banners_repository";

const BannersContext = createContext<BannersRepository | null>(null);

export function BannersProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new BannersRepositoryImpl(new BannersLocalDataSource(shop)),
    [shop],
  );
  return (
    <BannersContext.Provider value={repository}>{children}</BannersContext.Provider>
  );
}

export function useBannersRepository(): BannersRepository {
  const repository = useContext(BannersContext);
  if (!repository) throw new Error("Missing BannersProvider");
  return repository;
}
