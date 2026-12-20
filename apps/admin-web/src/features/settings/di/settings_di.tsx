import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "@shop/shared/di/shared_di";
import { SettingsLocalDataSource } from "../data/data_source/local/settings_local_data_source";
import { SettingsRepositoryImpl } from "../data/repo/settings_repository_impl";
import type { SettingsRepository } from "../data/repo/settings_repository";

const SettingsContext = createContext<SettingsRepository | null>(null);

/**
 * `repository` is a test seam: the composition root passes nothing and the provider builds the
 * local implementation, while a test can pass a repository that answers late or fails.
 */
export function SettingsProvider({
  children,
  repository: injected,
}: {
  children: ReactNode;
  repository?: SettingsRepository;
}) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      injected ?? new SettingsRepositoryImpl(new SettingsLocalDataSource(shop)),
    [shop, injected],
  );
  return (
    <SettingsContext.Provider value={repository}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettingsRepository(): SettingsRepository {
  const repository = useContext(SettingsContext);
  if (!repository) throw new Error("Missing SettingsProvider");
  return repository;
}
