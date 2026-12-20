export type LocationState = "idle" | "pending" | "failed";

export type CheckoutState = {
  gps: LocationState;
  fee?: number;
};
