import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { SettingsLocalDataSource } from "../data/data_source/local/settings_local_data_source";
import { SettingsRepositoryImpl } from "../data/repo/settings_repository_impl";
import type { SettingsRepository } from "../data/repo/settings_repository";

const SettingsContext = createContext<SettingsRepository | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new SettingsRepositoryImpl(new SettingsLocalDataSource(shop)),
    [shop],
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
