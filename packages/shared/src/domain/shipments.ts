import { z } from "zod";
import { supplierId, type Supplier, type SupplierId } from "./suppliers";
import type { Offer } from "./offers";
import { stages, type Stage } from "./stages";

/**
 * One customer order can carry several shipments, one per supplier. Each shipment has its own
 * delivery fee, its own status and its own item-level returns; the order's stage is the least
 * advanced shipment.
 */
const label = z.string().trim().min(1).max(100);
const price = z.int().min(1).max(99999999);
const at = z.iso.datetime().optional();

export const returnSchema = z.object({
  sku: label,
  quantity: z.int().positive().max(9999),
  reason: z.string().trim().min(1).max(200),
  status: z.enum(["Requested", "Accepted", "Rejected", "Received"]),
  at,
});
export type Return = z.infer<typeof returnSchema>;

export const shipmentItemSchema = z.object({
  /** A bundle line names the bundle; its components are what fulfilment picks. */
  bundleId: label.optional(),
  components: z
    .array(z.object({ offerId: label, quantity: z.int().min(1).max(999) }))
    .optional(),
  offerId: label,
  productId: label,
  supplier: supplierId,
  sku: label,
  name: label,
  ar: label.optional(),
  image: z.union([z.int().min(0).max(11), z.string()]),
  price,
  quantity: z.int().positive().max(9999),
  options: z.record(label, label).optional(),
  packSize: z.int().min(2).max(9999).optional(),
});
export type ShipmentItem = z.infer<typeof shipmentItemSchema>;

export const shipmentSchema = z.object({
  supplier: supplierId,
  /**
   * The seller's own names, as the catalogue sent them with this order. A storefront reading the
   * API holds no supplier book of its own, so without these the shipment heading printed the id
   * the order happens to key on - `kelancare-supply` where a buyer reads a name.
   */
  supplierName: z.string().trim().min(1).max(80).optional(),
  supplierAr: z.string().trim().min(1).max(80).optional(),
  /**
   * The seller's terms as this order carries them: preparation time, return window and its
   * sentence, the fee it charged. A storefront reading the API holds no supplier book of its own,
   * so without these the order page fell back to defaults - a shipment that says it ships in one
   * day and has no return window, for a seller that ships in two and allows ten days.
   */
  supplierSummary: z
    .object({
      id: z.string().min(1),
      name: z.string().min(1),
      ar: z.string().min(1),
      initials: z.string().min(1).max(4).optional(),
      fee: z.int().nonnegative().nullable().optional(),
      prepDays: z.int().min(0).max(30),
      rating: z.number().min(0).max(5).optional(),
      area: z.string().max(80).optional(),
      returnWindowDays: z.int().min(0).max(90),
      returnPolicy: z.string().max(160),
      returnPolicyAr: z.string().max(160),
      status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
    })
    .optional(),
  stage: z.enum(stages),
  deliveryFee: z.int().nonnegative(),
  /**
   * Where the fee came from, so a later change to the supplier or the zone cannot rewrite it.
   * "imported" is a fee that arrived with a migrated order: it was charged by the previous
   * store, so it is neither the supplier's current fee nor the zone's.
   */
  feeSource: z.enum(["supplier", "zone", "imported", "none"]),
  shippedAt: at,
  deliveredAt: at,
  receivedAt: at,
  items: z.array(shipmentItemSchema).nonempty(),
  returns: z.array(returnSchema).default([]),
});
export type Shipment = z.infer<typeof shipmentSchema>;

/**
 * The supplier's own fee when it has one, otherwise the zone fee. Never both.
 */
export function deliveryFee(
  supplier: Supplier | undefined,
  zoneFee: number,
): { fee: number; source: "supplier" | "zone" } {
  if (supplier?.fee !== undefined) return { fee: supplier.fee, source: "supplier" };
  return { fee: zoneFee, source: "zone" };
}

/** The order is only as advanced as its least advanced shipment. */
export function aggregateStage(shipments: { stage: Stage }[]): Stage {
  if (!shipments.length) return "Processing";
  return shipments
    .map((shipment) => shipment.stage)
    .sort((a, b) => stages.indexOf(a) - stages.indexOf(b))[0];
}

export function shipmentsBySupplier(shipments: Shipment[]) {
  const map = new Map<SupplierId, Shipment[]>();
  for (const shipment of shipments) {
    map.set(shipment.supplier, [...(map.get(shipment.supplier) ?? []), shipment]);
  }
  return map;
}

/**
 * What the customer will be charged for delivery: the sellers' own fees, and the district's fee
 * once for the address the buyer chose.
 *
 * The district fee used to be the fallback a seller without a fee was charged, per shipment, so
 * the checkout could print the district's rate and still not charge it whenever every seller set
 * its own. It is now its own charge: one amount, once per order, for the address the buyer
 * picked, kept apart from the sellers' fees so the order can show and audit it on its own line.
 * `fee` is the delivery charge in total, which is what the checkout prints and the order writes.
 */
export function cartDeliveryFee(
  lines: { id: string; offerId?: string; bundleId?: string }[],
  products: { id: string; offers?: Offer[] }[],
  suppliers: Supplier[],
  zoneFee: number,
  bundles: { id: string; supplier: string }[],
): {
  fee: number;
  shipments: { supplier: SupplierId; fee: number; source: "supplier" | "none" }[];
  districtFee: number;
} {
  const byId = new Map(products.map((product) => [product.id, product]));
  const owners = new Map<SupplierId, { fee: number; source: "supplier" | "none" }>();
  for (const line of lines) {
    // A bundle line belongs to the bundle's supplier; a product line to its offer's.
    const supplier =
      (line.bundleId
        ? bundles.find((bundle) => bundle.id === line.bundleId)?.supplier
        : undefined) ??
      byId.get(line.id)?.offers?.find((candidate) => candidate.id === line.offerId)
        ?.supplier ??
      byId.get(line.id)?.offers?.[0]?.supplier;
    if (!supplier) continue;
    if (!owners.has(supplier)) {
      // The seller's own fee or nothing: the district's fee is charged once, on its own line,
      // and folding it into a shipment here is what made the printed rate and the charged total
      // two different numbers.
      const own = suppliers.find((candidate) => candidate.id === supplier)?.fee;
      owners.set(
        supplier,
        own === undefined ? { fee: 0, source: "none" } : { fee: own, source: "supplier" },
      );
    }
  }
  const shipments = [...owners.entries()].map(([supplier, charge]) => ({
    supplier,
    fee: charge.fee,
    source: charge.source,
  }));
  const districtFee = zoneFee;
  return {
    fee: shipments.reduce((sum, shipment) => sum + shipment.fee, 0) + districtFee,
    shipments,
    districtFee,
  };
}
