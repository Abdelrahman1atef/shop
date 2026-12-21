import { z } from "zod";
import { piastres } from "./money.js";

/**
 * Shop-wide settings. Tax is one rate for the pilot, stored as basis points so the arithmetic
 * stays integer; a category-level rate can land later without re-quoting an existing order,
 * because every order line keeps the rate it was charged at.
 */
export const taxSettingSchema = z.object({
  mode: z.literal("single"),
  rateBps: z.int().min(0).max(10000),
});
export type TaxSetting = z.infer<typeof taxSettingSchema>;

export const settingsSchema = z.object({
  submissions: z.boolean(),
  review: z.boolean(),
  multiSupplierCart: z.boolean(),
  accent: z.enum(["blue", "green", "purple"]),
  defaultLanguage: z.enum(["ar", "en"]),
  tax: taxSettingSchema,
  cancelWindowMinutes: z.int().min(0).max(1440),
});
export type Settings = z.infer<typeof settingsSchema>;

export const settingsPatchSchema = settingsSchema.partial();

export const overviewSchema = z.object({
  counts: z.object({
    products: z.int().nonnegative(),
    published: z.int().nonnegative(),
    pending: z.int().nonnegative(),
    rejected: z.int().nonnegative(),
    suppliers: z.int().nonnegative(),
    customers: z.int().nonnegative(),
    orders: z.int().nonnegative(),
    openCases: z.int().nonnegative(),
  }),
  value: piastres,
  recentOrders: z.array(
    z.object({
      id: z.string().min(1),
      number: z.string().min(1),
      supplier: z.string().min(1),
      stage: z.string().min(1),
      value: piastres,
      at: z.iso.datetime(),
    }),
  ),
  pendingProposals: z.int().nonnegative(),
});
export type Overview = z.infer<typeof overviewSchema>;

export const auditEventSchema = z.object({
  id: z.string().min(1),
  actorId: z.string().min(1),
  actorRole: z.enum(["customer", "supplier", "admin"]),
  action: z.string().min(1),
  targetType: z.string().min(1),
  targetId: z.string().nullable(),
  at: z.iso.datetime(),
});
export type AuditEvent = z.infer<typeof auditEventSchema>;
