/** One order or shipment moves Processing → Shipped → Delivered. */
export const stages = ["Processing", "Shipped", "Delivered"] as const;
export type Stage = (typeof stages)[number];
