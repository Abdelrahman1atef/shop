import { createContext, useContext, useMemo, type ReactNode } from "react";
import { ShopRepositoryImpl } from "../data/repo/shop_repository_impl";
import type { ShopRepository } from "../data/repo/shop_repository";

const ShopRepositoryContext = createContext<ShopRepository | null>(null);

export function SharedProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(() => new ShopRepositoryImpl(), []);
  return (
    <ShopRepositoryContext.Provider value={repository}>
      {children}
    </ShopRepositoryContext.Provider>
  );
}

export function useShopRepository(): ShopRepository {
  const repository = useContext(ShopRepositoryContext);
  if (!repository) throw new Error("Missing SharedProvider");
  return repository;
}
