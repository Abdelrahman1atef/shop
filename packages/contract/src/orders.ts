import { z } from "zod";
import { piastres, positivePiastres } from "./money.js";
import { cartLineInputSchema, checkoutSchema, selectionSchema } from "./cart.js";
import { addressSchema, phoneNumber } from "./identity.js";
import { reviewSchema, sellerSummarySchema } from "./catalogue.js";

/** One order or one shipment moves forward one step at a time, and never backwards. */
export const orderStages = ["PROCESSING", "SHIPPED", "DELIVERED"] as const;
export type OrderStage = (typeof orderStages)[number];

export const paymentMethods = ["COD", "TRANSFER"] as const;
export const paymentStates = ["NONE", "PENDING", "PAID", "REFUNDED"] as const;
export const caseKinds = ["CANCEL", "RETURN", "COMPLAINT"] as const;
export const caseStatuses = ["OPEN", "ACCEPTED", "REJECTED", "RECEIVED"] as const;

export const orderLineSchema = z.object({
  id: z.string().min(1),
  offerId: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(1),
  ar: z.string().min(1),
  brand: z.string().min(1),
  image: z.string().nullable(),
  packLabel: z.string().max(60).nullable(),
  options: selectionSchema.default({}),
  unitPrice: positivePiastres,
  quantity: z.int().min(1),
  lineTotal: piastres,
  taxBps: z.int().nonnegative().nullable(),
  taxAmount: piastres.nullable(),
  reviewed: z.boolean().default(false),
});
export type OrderLine = z.infer<typeof orderLineSchema>;

/** A seller's own part of one order: its lines, its stage, its fee. */
export const shipmentSchema = z.object({
  id: z.string().min(1),
  supplier: sellerSummarySchema,
  stage: z.enum(orderStages),
  deliveryFee: piastres,
  subtotal: piastres,
  lines: z.array(orderLineSchema),
  shippedAt: z.iso.datetime().nullable(),
  deliveredAt: z.iso.datetime().nullable(),
  receivedAt: z.iso.datetime().nullable(),
  version: z.int(),
});
export type Shipment = z.infer<typeof shipmentSchema>;

export const orderCaseSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(caseKinds),
  ref: z.string().min(1).max(40),
  status: z.enum(caseStatuses),
  offerId: z.string().min(1).nullable(),
  quantity: z.int().min(1).nullable(),
  note: z.string().max(300).nullable(),
  at: z.iso.datetime(),
});
export type OrderCase = z.infer<typeof orderCaseSchema>;

export const orderSchema = z.object({
  id: z.string().min(1),
  number: z.string().min(1),
  /** The least advanced shipment, which is what the customer is told. */
  stage: z.enum(orderStages),
  placedBy: z.object({ id: z.string(), name: z.string(), phone: phoneNumber.optional() }),
  address: addressSchema,
  shipments: z.array(shipmentSchema),
  cases: z.array(orderCaseSchema),
  paymentMethod: z.enum(paymentMethods),
  paymentState: z.enum(paymentStates),
  subtotal: piastres,
  discountTotal: piastres,
  taxTotal: piastres,
  deliveryFee: piastres,
  /** The district's delivery fee, its own amount so it can be shown and audited apart. */
  districtFee: piastres,
  grandTotal: piastres,
  currency: z.literal("EGP"),
  selfCancelUntil: z.iso.datetime().nullable(),
  cancelledAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  version: z.int(),
});
export type Order = z.infer<typeof orderSchema>;

export const orderRowSchema = orderSchema.pick({
  id: true,
  number: true,
  stage: true,
  grandTotal: true,
  currency: true,
  createdAt: true,
  cancelledAt: true,
});
export type OrderRow = z.infer<typeof orderRowSchema>;

/**
 * The order request: the checkout body plus the lines being bought.
 *
 * A line is the same shape a cart line takes, and it is only a reference: it names an offer, a
 * pack and a quantity, never a price. The server prices every line from its own `Offer` row, so
 * a browser that sends its own numbers changes nothing about what it is charged.
 *
 * `expectedGrandTotal` is the total the buyer was shown. The server compares it with the total
 * it computed itself, and a difference refuses the order rather than charging a number nobody
 * agreed to.
 */
/**
 * The shape of an order request, as a number the client sends and the server checks.
 *
 * A deploy that changes what the server prices - this one adds the district's delivery fee - must
 * not accept a request built by a client that does not know about it. The total check alone
 * cannot do that: where the old and new formulas coincide it lets a stale client through. So the
 * marker is checked first, before any pricing, and a mismatch is its own refusal with its own
 * code, which also makes it distinguishable from a cart that genuinely changed.
 *
 * 2: the district's delivery fee is charged once, as its own amount.
 */
export const ORDER_CONTRACT_VERSION = 2;

export const orderRequestSchema = checkoutSchema.extend({
  /**
   * Optional so an older client is refused with VERSION_MISMATCH rather than a validation error:
   * the refusal should say what happened, and a missing marker is exactly a version mismatch.
   */
  contractVersion: z.int().optional(),
  lines: z.array(cartLineInputSchema).min(1).max(50),
});
export type OrderRequest = z.infer<typeof orderRequestSchema>;

/** The buyer's own orders, newest first, and how many there are. */
export const orderListSchema = z.object({
  orders: z.array(orderSchema),
  total: z.int().nonnegative(),
});
export type OrderList = z.infer<typeof orderListSchema>;

export const advanceShipmentSchema = z.object({
  stage: z.enum(orderStages),
  note: z.string().trim().max(300).optional(),
});

export const advanceOrderSchema = z.object({
  stage: z.enum(orderStages),
  reason: z.string().trim().min(3).max(300),
});

export const returnRequestSchema = z.object({
  offerId: z.string().min(1),
  quantity: z.int().min(1),
  reason: z.string().trim().min(3).max(300),
});
export const complaintSchema = z.object({
  note: z.string().trim().min(3).max(300),
});
export const rateLineSchema = z.object({
  rating: z.int().min(1).max(5),
  text: z.string().trim().max(1000).optional(),
});
export const caseDecisionSchema = z.object({
  status: z.enum(caseStatuses),
  note: z.string().trim().max(300).optional(),
});

/** What the order screen needs about the two clocks it shows. */
export const orderRulesSchema = z.object({
  cancelWindowMinutes: z.int().min(0),
  returnWindowDays: z.int().min(0),
});

export const reviewableLineSchema = orderLineSchema.extend({
  review: reviewSchema.nullable(),
});
