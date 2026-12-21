import { z } from "zod";
import { piastres, positivePiastres } from "./money.js";
import { offerSchema, productCardSchema } from "./catalogue.js";
import { addressSchema } from "./identity.js";

export const selectionSchema = z.record(z.string().max(60), z.string().max(60));

export const cartLineInputSchema = z
  .object({
    offerId: z.string().min(1).optional(),
    bundleId: z.string().min(1).optional(),
    options: selectionSchema.optional(),
    packSize: z.int().min(2).max(9999).optional(),
    quantity: z.int().min(1).max(999),
  })
  .refine((line) => !!line.offerId !== !!line.bundleId, {
    message: "A line is either an offer or a bundle",
  });
export type CartLineInput = z.infer<typeof cartLineInputSchema>;

export const cartLineSchema = z.object({
  id: z.string().min(1),
  offer: offerSchema.optional(),
  bundle: z
    .object({ id: z.string().min(1), name: z.string(), ar: z.string(), price: positivePiastres })
    .optional(),
  product: productCardSchema.optional(),
  options: selectionSchema.default({}),
  packSize: z.int().nullable(),
  quantity: z.int().min(1),
  unitPrice: positivePiastres,
  lineTotal: piastres,
  purchasable: z.boolean(),
  /** True when the price moved since the line was added, which the buyer has to accept. */
  priceChanged: z.boolean().default(false),
  issues: z.array(z.enum(["NOT_FOUND", "NOT_PUBLISHED", "UNPRICED", "OUT_OF_STOCK", "PRICE_CHANGED"])).default([]),
});
export type CartLine = z.infer<typeof cartLineSchema>;

export const cartSchema = z.object({
  id: z.string().min(1),
  version: z.int(),
  lines: z.array(cartLineSchema),
  subtotal: piastres,
  suppliers: z.array(z.string()),
  multiSupplier: z.boolean(),
  itemCount: z.int().nonnegative(),
});
export type Cart = z.infer<typeof cartSchema>;

/** The quote a checkout screen shows before the order exists. One row per supplier. */
export const quoteSchema = z.object({
  subtotal: piastres,
  discountTotal: piastres,
  taxTotal: piastres,
  deliveryFee: piastres,
  grandTotal: piastres,
  currency: z.literal("EGP"),
  taxRateBps: z.int().nonnegative(),
  shipments: z.array(
    z.object({
      supplierId: z.string().min(1),
      supplierName: z.string().min(1),
      subtotal: piastres,
      deliveryFee: piastres,
      taxTotal: piastres,
      prepDays: z.int().min(0).max(30),
      lines: z.array(cartLineSchema),
    }),
  ),
  blocked: z
    .array(z.object({ code: z.string().min(1), message: z.string().min(1), supplierId: z.string().optional() }))
    .default([]),
});
export type Quote = z.infer<typeof quoteSchema>;

export const checkoutSchema = z.object({
  address: addressSchema,
  rememberAddress: z.boolean().default(false),
  paymentMethod: z.enum(["COD", "TRANSFER"]),
  expectedGrandTotal: piastres,
  note: z.string().trim().max(300).optional(),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;
