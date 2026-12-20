import { useEffect, useMemo } from "react";
import { useShop } from "../../../shared/state/use_shop";
import { useProductDetailsRepository } from "../di/product_details_di";
import type { ProductDetailsState } from "./product_details_states";
import { useProductDetailsStore } from "./product_details_store";

export function useProductDetails(id: string, packed: boolean): ProductDetailsState {
  const repository = useProductDetailsRepository();
  const { shop } = useShop();
  const setScreen = useProductDetailsStore((state) => state.setScreen);
  const choosePack = useProductDetailsStore((state) => state.choosePack);
  const screen = useMemo<ProductDetailsState>(() => {
    const answer = repository.load(id, 4);
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", details: answer.value }
      : { status: "error", failure: answer.error };
  }, [repository, id, shop]);
  const pack = screen.status === "success" ? screen.details.product?.pack : undefined;
  useEffect(() => {
    choosePack(packed && pack && (screen.status === "success" && screen.details.product!.stock >= pack.size) ? pack.size : undefined);
  }, [packed, pack, choosePack, screen]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
