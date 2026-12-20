import type { SupplierId } from "../../domain/suppliers";

/**
 * Every mapping is explicit. A record that is not named here is not imported; it becomes a
 * conflict for review instead of being guessed at.
 */

/** Today's admin-owned listings become Kelancare Supply's; supplier-owned ones stay with Nile. */
export const supplierForOwner: Record<"admin" | "supplier", SupplierId> = {
  admin: "kelancare-supply",
  supplier: "nile-supply",
};

/** The preview's three sellers, by the order they appear in its sample data. */
export const supplierForPreviewSeller: SupplierId[] = [
  "nile-supply",
  "cairo-dental",
  "delta-dental",
];

/**
 * Preview catalog index to master product id. Two preview entries that describe the same
 * product (index 0 and index 5 are both 3M composites) are both mapped, and the second one is
 * listed as a duplicate so it waits for review instead of silently overwriting the first.
 */
export const masterForPreviewProduct: Record<number, string> = {
  0: "D101",
  1: "D103",
  2: "D106",
  3: "D108",
  4: "D111",
  5: "D101",
};

export const duplicatePreviewProducts = [5];

/** Preview stages to the marketplace's three. Anything earlier than shipped is Processing. */
export const stageForPreviewStage = {
  New: "Processing",
  Processing: "Processing",
  "Ready to ship": "Processing",
  Shipped: "Shipped",
  Delivered: "Delivered",
  Delayed: "Processing",
  Cancelled: "Processing",
} as const;
