import { create } from "zustand";
import type { LocationState } from "./checkout_states";

type CheckoutStore = {
  gps: LocationState;
  /** The chosen district's delivery fee, as the delivery book quotes it. */
  fee?: number;
  /** The district the fee belongs to, so the summary can name the line. */
  district?: string;
  setGps: (gps: LocationState) => void;
  setFee: (fee?: number, district?: string) => void;
};

export const useCheckoutStore = create<CheckoutStore>()((set) => ({
  gps: "idle",
  fee: undefined,
  district: undefined,
  setGps: (gps) => set({ gps }),
  setFee: (fee, district) => set({ fee, district }),
}));
