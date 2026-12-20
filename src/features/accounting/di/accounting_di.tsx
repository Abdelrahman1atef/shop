import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { AccountingLocalDataSource } from "../data/data_source/local/accounting_local_data_source";
import { AccountingRepositoryImpl } from "../data/repo/accounting_repository_impl";
import type { AccountingRepository } from "../data/repo/accounting_repository";

const AccountingContext = createContext<AccountingRepository | null>(null);

export function AccountingProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new AccountingRepositoryImpl(new AccountingLocalDataSource(shop)),
    [shop],
  );
  return (
    <AccountingContext.Provider value={repository}>
      {children}
    </AccountingContext.Provider>
  );
}

export function useAccountingRepository(): AccountingRepository {
  const repository = useContext(AccountingContext);
  if (!repository) throw new Error("Missing AccountingProvider");
  return repository;
}
