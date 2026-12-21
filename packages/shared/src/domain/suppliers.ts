import { z } from "zod";

/**
 * The four suppliers the marketplace simulates. Every commercial record — an offer, a
 * shipment, an invoice line — belongs to exactly one of them.
 */
/**
 * The built-in suppliers. Their ids are stable and never change; a seed may add as many more as
 * it likes, so a supplier id is any id that exists in the shop's supplier registry.
 */
export const builtInSupplierIds = [
  "kelancare-supply",
  "nile-supply",
  "cairo-dental",
  "delta-dental",
] as const;
export type BuiltInSupplierId = (typeof builtInSupplierIds)[number];
/** Any registered supplier id. Membership is checked against the shop's registry. */
export type SupplierId = string;

export const supplierId = z.string().trim().min(1).max(64);

export const supplierStatuses = ["active", "suspended"] as const;
export type SupplierStatus = (typeof supplierStatuses)[number];

const supplierLabel = z.string().trim().min(1).max(60);
export const supplierSchema = z.object({
  id: supplierId,
  name: supplierLabel,
  ar: supplierLabel,
  initials: z.string().trim().min(2).max(2),
  /** Per-supplier delivery fee in piastres. Unset means the zone fee applies. */
  fee: z.int().nonnegative().max(999999).optional(),
  prepDays: z.int().min(0).max(30),
  rating: z.number().min(0).max(5),
  area: supplierLabel,
  policy: z.string().trim().max(80),
  /**
   * How long after delivery a customer can request a return. This number is the one the store
   * enforces and the one the product page prints, so the policy sentences below never repeat it:
   * a sentence that repeats a number can drift away from the field it copied.
   */
  returnWindowDays: z.int().min(0).max(90).default(14),
  returnPolicy: z
    .string()
    .trim()
    .max(160)
    .default("Unopened items in their original packaging."),
  returnPolicyAr: z
    .string()
    .trim()
    .max(160)
    .default("المنتجات غير المفتوحة بغلافها الأصلي."),
  /**
   * Whether the shop is still selling this supplier's listings. A suspended supplier keeps its
   * products, its terms and its history; it stops being offered. See the `supplierStatus`
   * command for what suspension does to the catalogue.
   */
  status: z.enum(supplierStatuses).default("active"),
  /**
   * The offers this supplier's suspension took off the shelf. Suspending hides the published
   * offers and records exactly those ids here, so resuming puts back the ones it took and
   * leaves an offer that was already hidden hidden.
   */
  suspendedOffers: z.array(z.string().trim().min(1).max(100)).optional(),
});
export type Supplier = z.infer<typeof supplierSchema>;

/** Kelancare's own store is a supplier like any other, never the admin. */
export const defaultSuppliers = (): Supplier[] => [
  {
    id: "kelancare-supply",
    name: "Kelancare Supply",
    ar: "كيلان كير سبلاي",
    status: "active",
    initials: "KS",
    prepDays: 1,
    rating: 4.9,
    area: "Cairo & Giza",
    policy: "Sealed packs only",
    returnWindowDays: 14,
    returnPolicy: "Unopened items in their original packaging.",
    returnPolicyAr: "المنتجات غير المفتوحة بغلافها الأصلي.",
  },
  {
    id: "nile-supply",
    name: "Nile Supply",
    ar: "نايل سبلاي",
    status: "active",
    initials: "NS",
    prepDays: 1,
    rating: 4.9,
    area: "Cairo & Giza",
    policy: "Sealed packs only",
    returnWindowDays: 14,
    returnPolicy: "Unopened items in their original packaging.",
    returnPolicyAr: "المنتجات غير المفتوحة بغلافها الأصلي.",
  },
  {
    id: "cairo-dental",
    name: "Cairo Dental",
    ar: "كايرو دنتال",
    status: "active",
    initials: "CD",
    prepDays: 2,
    rating: 4.8,
    area: "Greater Cairo",
    policy: "Request a pickup",
    returnWindowDays: 7,
    returnPolicy: "Unopened items only; the supplier arranges the pickup.",
    returnPolicyAr: "المنتجات غير المفتوحة فقط، والمورّد يرتب الاستلام.",
  },
  {
    id: "delta-dental",
    name: "Delta Dental",
    ar: "دلتا دنتال",
    status: "active",
    initials: "DD",
    prepDays: 3,
    rating: 4.7,
    area: "Cairo & the Delta",
    policy: "Contact the store first",
    returnWindowDays: 10,
    returnPolicy: "Unopened items only; contact the store first.",
    returnPolicyAr: "المنتجات غير المفتوحة فقط، وتواصل مع المتجر أولًا.",
  },
];

/** Whether the shop is selling this supplier's listings today. */
export function supplierOpen(supplier: Supplier | undefined): boolean {
  return supplier?.status !== "suspended";
}

/** The four built-in suppliers, used when a snapshot predates the registry. */
export function supplierById(
  suppliers: Supplier[],
  id: SupplierId,
): Supplier | undefined {
  return suppliers.find((supplier) => supplier.id === id);
}

/**
 * The supplier the current supplier workspace acts as. One role per staff user, so this is a
 * single identity; a later phase replaces it with the signed-in supplier.
 */
export const activeSupplierId: SupplierId = "nile-supply";

/** The policy sentence for the language being read, or nothing when the supplier wrote none. */
/**
 * The supplier's return policy in the reader's language.
 *
 * Both values are guaranteed by the data and checked by
 * `tests/supplier-languages.test.ts`: every built-in and every generated demo
 * supplier carries both, so this never has to choose. The fallback is for a
 * snapshot written before the Arabic field existed, where printing the other
 * language is better than printing nothing; it is not a licence to ship one.
 */
export function returnPolicyFor(
  supplier: Supplier,
  language: "en" | "ar",
): string {
  const wanted =
    language === "ar" ? supplier.returnPolicyAr : supplier.returnPolicy;
  const other =
    language === "ar" ? supplier.returnPolicy : supplier.returnPolicyAr;
  return wanted?.trim() ? wanted : (other ?? "");
}

export function supplierName(id: SupplierId, suppliers: Supplier[]): string {
  return suppliers.find((supplier) => supplier.id === id)?.name ?? id;
}

/**
 * The registry a snapshot validates against: the four built-in suppliers first, then whatever a
 * seed adds. Demo identities stay in the seed, never here.
 */
export function supplierRegistry(extra: Supplier[] = []): Supplier[] {
  const seen = new Set<string>(builtInSupplierIds);
  const registry = defaultSuppliers();
  for (const supplier of extra) {
    if (seen.has(supplier.id)) continue;
    seen.add(supplier.id);
    registry.push(supplier);
  }
  return registry;
}
