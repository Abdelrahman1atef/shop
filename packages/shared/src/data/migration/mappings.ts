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

/**
 * The preview catalogue's configuration axes, by preview product index. The preview encodes a
 * choice as `product-seller-value-format-pack`, so an offer's configuration can only be named
 * when these axes are known. tests/migration.test.ts asserts this table still matches the
 * preview's own catalog, so a change there fails a test instead of drifting.
 */
export const previewConfiguration: Record<
  number,
  { option: string; values: string[]; formats: string[]; packSize?: number }
> = {
  0: { option: "Shade", values: ["A1", "A2", "A3", "B1"], formats: ["Syringe", "Capsules"], packSize: 4 },
  1: { option: "Size", values: ["S", "M", "L"], formats: ["Box"], packSize: 10 },
  2: { option: "Tip size", values: ["20", "25", "30"], formats: ["Set of 5"], packSize: 3 },
  3: { option: "Arch", values: ["Upper", "Lower"], formats: ["Single"], packSize: 2 },
  4: { option: "Color", values: ["Blue", "White"], formats: ["Box"], packSize: 5 },
  5: { option: "Shade", values: ["A1", "A2", "A3"], formats: ["Syringe", "Capsules"], packSize: 4 },
};

/** `product-seller-value-format-pack`, the preview's own offer key. */
export function parsePreviewOfferKey(key: string) {
  const parts = key.split("-").map(Number);
  if (parts.length !== 5 || parts.some((part) => !Number.isInteger(part))) return null;
  const [product, seller, value, format, pack] = parts;
  return { product, seller, value, format, pack };
}
