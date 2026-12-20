import { create } from "zustand";
import type { DeliveryZonesState } from "./delivery_zones_states";

type DeliveryZonesStore = {
  screen: DeliveryZonesState;
  setScreen: (screen: DeliveryZonesState) => void;
};

export const useDeliveryZonesStore = create<DeliveryZonesStore>()((set) => ({
  screen: { status: "loading" },
  setScreen: (screen) => set({ screen }),
}));
