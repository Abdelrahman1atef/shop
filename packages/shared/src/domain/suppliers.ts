import { z } from "zod";

/**
 * The four suppliers the marketplace simulates. Every commercial record — an offer, a
 * shipment, an invoice line — belongs to exactly one of them.
 */
export const supplierIds = [
  "kelancare-supply",
  "nile-supply",
  "cairo-dental",
  "delta-dental",
] as const;
export type SupplierId = (typeof supplierIds)[number];

const supplierLabel = z.string().trim().min(1).max(60);
export const supplierSchema = z.object({
  id: z.enum(supplierIds),
  name: supplierLabel,
  ar: supplierLabel,
  initials: z.string().trim().min(2).max(2),
  /** Per-supplier delivery fee in piastres. Unset means the zone fee applies. */
  fee: z.int().nonnegative().max(999999).optional(),
  prepDays: z.int().min(0).max(30),
  rating: z.number().min(0).max(5),
  area: supplierLabel,
  policy: z.string().trim().max(80),
  /** How long after delivery a customer can request a return, and the policy shown with it. */
  returnWindowDays: z.int().min(0).max(90).default(14),
  returnPolicy: z.string().trim().max(160).default("Unopened items within 14 days of delivery."),
});
export type Supplier = z.infer<typeof supplierSchema>;

/** Kelancare's own store is a supplier like any other, never the admin. */
export const defaultSuppliers = (): Supplier[] => [
  {
    id: "kelancare-supply",
    name: "Kelancare Supply",
    ar: "كيلان كير سبلاي",
    initials: "KS",
    prepDays: 1,
    rating: 4.9,
    area: "Cairo & Giza",
    policy: "Sealed packs only",
    returnWindowDays: 14,
    returnPolicy: "Unopened items within 14 days of delivery.",
  },
  {
    id: "nile-supply",
    name: "Nile Supply",
    ar: "نايل سبلاي",
    initials: "NS",
    prepDays: 1,
    rating: 4.9,
    area: "Cairo & Giza",
    policy: "Sealed packs only",
    returnWindowDays: 14,
    returnPolicy: "Unopened items within 14 days of delivery.",
  },
  {
    id: "cairo-dental",
    name: "Cairo Dental",
    ar: "كايرو دنتال",
    initials: "CD",
    prepDays: 2,
    rating: 4.8,
    area: "Greater Cairo",
    policy: "Request a pickup",
    returnWindowDays: 7,
    returnPolicy: "Unopened items within 7 days; pickup arranged by the supplier.",
  },
  {
    id: "delta-dental",
    name: "Delta Dental",
    ar: "دلتا دنتال",
    initials: "DD",
    prepDays: 3,
    rating: 4.7,
    area: "Cairo & the Delta",
    policy: "Contact the store first",
    returnWindowDays: 10,
    returnPolicy: "Unopened items within 10 days; contact the store first.",
  },
];

export function supplierName(id: SupplierId, suppliers: Supplier[]): string {
  return suppliers.find((supplier) => supplier.id === id)?.name ?? id;
}
