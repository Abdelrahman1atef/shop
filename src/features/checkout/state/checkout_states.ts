export type CheckoutState = {
  gps: "idle" | "pending" | "failed";
  fee?: number;
};
