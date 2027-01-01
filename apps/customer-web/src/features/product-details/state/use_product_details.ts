import { useEffect } from "react";
import { useRead } from "@shop/core/query/use_read";
import { queryKeys } from "@shop/core/query/query_keys";
import { useShop } from "@shop/shared/state/use_shop";
import { useProductDetailsRepository } from "../di/product_details_di";
import type { ProductDetailsState } from "./product_details_states";
import { useProductDetailsStore } from "./product_details_store";

export function useProductDetails(
  id: string,
  packed: boolean,
): ProductDetailsState & { retry: () => void } {
  const repository = useProductDetailsRepository();
  const { shop } = useShop();
  const setScreen = useProductDetailsStore((state) => state.setScreen);
  const choosePack = useProductDetailsStore((state) => state.choosePack);
  const read = useRead(
    [...queryKeys.catalog.product(id), "details"],
    () => repository.load(id, 4),
    { staleTime: 10_000, revision: shop },
  );
  // Subscribed, so the page leaves its skeleton when the answer lands instead of waiting for an
  // unrelated render. `shop` is in the identity because the demo store is the source.
  const screen: ProductDetailsState & { retry: () => void } = (() => {
    if (read.status === "loading") return { status: "loading", retry: read.retry };
    if (read.status === "error") return { status: "error", failure: read.failure, retry: read.retry };
    return {
      status: "success",
      details: read.value,
      refreshing: read.refreshing,
      refreshFailure: read.refreshFailure,
      retry: read.retry,
    };
  })();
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
