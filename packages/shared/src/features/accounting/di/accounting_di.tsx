import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../di/shared_di";
import { AccountingLocalDataSource } from "../data/data_source/local/accounting_local_data_source";
import { AccountingRepositoryImpl } from "../data/repo/accounting_repository_impl";
import type { AccountingRepository } from "../data/repo/accounting_repository";

const AccountingContext = createContext<AccountingRepository | null>(null);

/**
 * `repository` is a test seam: the composition root passes nothing and the provider builds the
 * local implementation, while a test can pass a repository that answers late or fails.
 */
export function AccountingProvider({
  children,
  repository: injected,
}: {
  children: ReactNode;
  repository?: AccountingRepository;
}) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      injected ??
      new AccountingRepositoryImpl(new AccountingLocalDataSource(shop)),
    [shop, injected],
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
