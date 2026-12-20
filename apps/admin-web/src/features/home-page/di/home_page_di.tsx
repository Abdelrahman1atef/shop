import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "@shop/shared/di/shared_di";
import { HomePageLocalDataSource } from "../data/data_source/local/home_page_local_data_source";
import { HomePageRepositoryImpl } from "../data/repo/home_page_repository_impl";
import type { HomePageRepository } from "../data/repo/home_page_repository";

const HomePageContext = createContext<HomePageRepository | null>(null);

/**
 * `repository` is a test seam: the composition root passes nothing and the provider builds the
 * local implementation, while a test can pass a repository that answers late or fails.
 */
export function HomePageProvider({
  children,
  repository: injected,
}: {
  children: ReactNode;
  repository?: HomePageRepository;
}) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      injected ??
      new HomePageRepositoryImpl(new HomePageLocalDataSource(shop)),
    [shop, injected],
  );
  return (
    <HomePageContext.Provider value={repository}>
      {children}
    </HomePageContext.Provider>
  );
}

export function useHomePageRepository(): HomePageRepository {
  const repository = useContext(HomePageContext);
  if (!repository) throw new Error("Missing HomePageProvider");
  return repository;
}
