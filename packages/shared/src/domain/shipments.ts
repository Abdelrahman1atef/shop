import { z } from "zod";
import { supplierIds, type Supplier, type SupplierId } from "./suppliers";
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
  offerId: label,
  productId: label,
  supplier: z.enum(supplierIds),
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
  supplier: z.enum(supplierIds),
  stage: z.enum(stages),
  deliveryFee: z.int().nonnegative(),
  /** Where the fee came from, so a later change to the supplier or the zone cannot rewrite it. */
  feeSource: z.enum(["supplier", "zone"]),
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
