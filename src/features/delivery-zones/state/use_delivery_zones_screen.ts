import { useEffect, useMemo } from "react";
import { useShop } from "../../../shared/state/use_shop";
import { useDeliveryZonesRepository } from "../di/delivery_zones_di";
import type { DeliveryZonesState } from "./delivery_zones_states";
import { useDeliveryZonesStore } from "./delivery_zones_store";

export function useDeliveryZonesScreen(): DeliveryZonesState {
  const repository = useDeliveryZonesRepository();
  const { shop } = useShop();
  const setScreen = useDeliveryZonesStore((state) => state.setScreen);
  const screen = useMemo<DeliveryZonesState>(() => {
    const answer = repository.list();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", zones: answer.value.zones }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
