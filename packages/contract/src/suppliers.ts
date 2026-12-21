import { z } from "zod";
import { piastres, positivePiastres } from "./money.js";
import { productStatuses, sellerSummarySchema } from "./catalogue.js";
import { bilingual } from "./pagination.js";
import { orderStages } from "./orders.js";

export const supplierStatuses = ["ACTIVE", "SUSPENDED"] as const;
export const supplierMemberRoles = ["OWNER", "STAFF"] as const;

export const supplierSchema = sellerSummarySchema.extend({
  /** The sellers the shop deals with, as the admin sees them. */
  productCount: z.int().nonnegative().default(0),
  orderCount: z.int().nonnegative().default(0),
  value: piastres.default(0),
  suspendedOffers: z.int().nonnegative().default(0),
  members: z
    .array(
      z.object({
        userId: z.string().min(1),
        email: z.string().min(1),
        name: z.string().min(1),
        role: z.enum(supplierMemberRoles),
      }),
    )
    .default([]),
});
export type Supplier = z.infer<typeof supplierSchema>;

export const supplierWriteSchema = z.object({
  name: bilingual,
  initials: z.string().trim().length(2),
  fee: piastres.nullable().optional(),
  prepDays: z.int().min(0).max(30),
  area: z.string().trim().min(1).max(60),
  policy: z.string().trim().min(1).max(80),
  returnWindowDays: z.int().min(0).max(90),
  returnPolicy: z.string().trim().min(1).max(160),
  returnPolicyAr: z.string().trim().min(1).max(160),
});

export const proposalKinds = ["CREATE", "EDIT", "CATEGORY"] as const;
export const proposalStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;

/** A supplier's submission waiting on an admin decision. The payload is the change itself. */
export const proposalSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(proposalKinds),
  status: z.enum(proposalStatuses),
  supplier: sellerSummarySchema.pick({ id: true, name: true, ar: true, initials: true }),
  productId: z.string().min(1).nullable(),
  productName: z.string().nullable(),
  summary: z.string().max(200),
  payload: z.unknown(),
  rejection: z.string().max(300).nullable(),
  authorName: z.string().min(1),
  createdAt: z.iso.datetime(),
  decidedAt: z.iso.datetime().nullable(),
  decidedBy: z.string().nullable(),
});
export type Proposal = z.infer<typeof proposalSchema>;

export const proposalDecisionSchema = z.object({
  approve: z.boolean(),
  rejection: z.string().trim().max(300).optional(),
});

export const bundleItemSchema = z.object({
  offerId: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(1),
  ar: z.string().min(1),
  image: z.string().nullable(),
  quantity: z.int().min(1).max(999),
});

export const bundleSchema = z.object({
  id: z.string().min(1),
  supplierId: z.string().min(1),
  name: z.string().min(1),
  ar: z.string().min(1),
  price: positivePiastres,
  items: z.array(bundleItemSchema).min(1),
  status: z.enum(["PUBLISHED", "HIDDEN"]),
  version: z.int(),
});
export type Bundle = z.infer<typeof bundleSchema>;

export const bundleWriteSchema = z.object({
  name: z.string().trim().min(1).max(100),
  ar: z.string().trim().min(1).max(100),
  price: positivePiastres,
  items: z
    .array(z.object({ offerId: z.string().min(1), quantity: z.int().min(1).max(999) }))
    .min(1)
    .max(20),
});

/** The product a supplier writes. Catalogue facts only: price and stock are the offer's. */
export const productWriteSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  ar: z.string().trim().min(1).max(100),
  description: z.string().trim().max(4000).optional(),
  descriptionAr: z.string().trim().max(4000).optional(),
  brand: z.string().trim().min(1).max(80),
  specs: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  optionGroups: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        values: z.array(z.string().trim().min(1).max(60)).min(1).max(32),
        initial: z.string().trim().min(1).max(60),
      }),
    )
    .max(8)
    .default([]),
  imageKeys: z.array(z.string().min(1)).max(6).default([]),
});

export const offerWriteSchema = z.object({
  price: positivePiastres,
  original: positivePiastres.nullable().optional(),
  stock: z.int().min(0).max(9999),
  packSize: z.int().min(2).max(9999).nullable().optional(),
});

export const productReviewSchema = z.object({
  approve: z.boolean(),
  note: z.string().trim().max(300).optional(),
});

/** The sales report both the supplier workspace and the admin read, at different scopes. */
export const accountingQuerySchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  stage: z.enum([...orderStages, "ALL"]).default("ALL"),
  groupBy: z.enum(["product", "order"]).default("product"),
});
export type AccountingQuery = z.infer<typeof accountingQuerySchema>;

export const accountingReportSchema = z.object({
  totals: z.object({
    value: piastres,
    units: z.int().nonnegative(),
    orders: z.int().nonnegative(),
  }),
  byStage: z.array(z.object({ stage: z.enum(orderStages), value: piastres })),
  daily: z.array(z.object({ day: z.iso.date(), value: piastres })),
  rows: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      ar: z.string().min(1),
      units: z.int().nonnegative(),
      value: piastres,
    }),
  ),
});
export type AccountingReport = z.infer<typeof accountingReportSchema>;

export const supplierProductRowSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  ar: z.string().min(1),
  brand: z.string().min(1),
  image: z.string().nullable(),
  categoryId: z.string().min(1),
  status: z.enum(productStatuses),
  price: positivePiastres.nullable(),
  original: positivePiastres.nullable(),
  stock: z.int().min(0),
  packSize: z.int().nullable(),
  offerStatus: z.enum(["PUBLISHED", "HIDDEN", "SUSPENDED"]).nullable(),
  version: z.int(),
});
export type SupplierProductRow = z.infer<typeof supplierProductRowSchema>;
