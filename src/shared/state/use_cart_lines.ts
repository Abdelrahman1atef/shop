import { useMemo } from "react";
import { resolveCartLines, type CartLine } from "../domain/cart";
import { useShop } from "./use_shop";

export function useCartLines(): CartLine[] {
  const { shop } = useShop();
  return useMemo(() => resolveCartLines(shop), [shop]);
}
