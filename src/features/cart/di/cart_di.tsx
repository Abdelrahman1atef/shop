import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { CartLocalDataSource } from "../data/data_source/local/cart_local_data_source";
import { CartRepositoryImpl } from "../data/repo/cart_repository_impl";
import type { CartRepository } from "../data/repo/cart_repository";

const CartContext = createContext<CartRepository | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new CartRepositoryImpl(new CartLocalDataSource(shop)),
    [shop],
  );
  return <CartContext.Provider value={repository}>{children}</CartContext.Provider>;
}

export function useCartRepository(): CartRepository {
  const repository = useContext(CartContext);
  if (!repository) throw new Error("Missing CartProvider");
  return repository;
}
