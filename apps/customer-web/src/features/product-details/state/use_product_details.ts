import { useEffect, useMemo } from "react";
import { readThrough } from "@shop/core/query/read";
import { queryKeys } from "@shop/core/query/query_keys";
import { useShop } from "@shop/shared/state/use_shop";
import { useProductDetailsRepository } from "../di/product_details_di";
import type { ProductDetailsState } from "./product_details_states";
import { useProductDetailsStore } from "./product_details_store";

export function useProductDetails(id: string, packed: boolean): ProductDetailsState {
  const repository = useProductDetailsRepository();
  const { shop } = useShop();
  const setScreen = useProductDetailsStore((state) => state.setScreen);
  const choosePack = useProductDetailsStore((state) => state.choosePack);
  const screen = useMemo<ProductDetailsState>(() => {
    const answer = readThrough(
      [...queryKeys.catalog.product(id), "details"],
      () => repository.load(id, 4),
      { staleTime: 10_000 },
    );
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", details: answer.value }
      : { status: "error", failure: answer.error };
  }, [repository, id, shop]);
  const pack = screen.status === "success" ? screen.details.product?.pack : undefined;
  // The pack choice follows the product and the URL, not every store update: a cart change or
  // a shop refresh used to reset the selection back to single units.
  const packSize = pack?.size;
  useEffect(() => {
    choosePack(
      packed && packSize && (screen.status === "success" && screen.details.product!.stock >= packSize)
        ? packSize
        : undefined,
    );
  }, [packed, packSize, choosePack, screen.status]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
