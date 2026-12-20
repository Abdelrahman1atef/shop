import { create } from "zustand";
import type { LocationState } from "../presentation/sections/DeliveryFieldsSection";

type CheckoutStore = {
  gps: LocationState;
  fee?: number;
  setGps: (gps: LocationState) => void;
  setFee: (fee?: number) => void;
};

export const useCheckoutStore = create<CheckoutStore>()((set) => ({
  gps: "idle",
  fee: undefined,
  setGps: (gps) => set({ gps }),
  setFee: (fee) => set({ fee }),
}));
