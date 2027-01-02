import {
  pagesSchema,
  bannerIds,
  bannerId,
  accents,
  contentId,
  copySchema,
  languages,
} from "./content";
import { coordinates, sampleZones, zonesSchema } from "./delivery";
import { bundleProblems, bundleSchema } from "./bundles";
import { defaultHome, homeSchema } from "./home";
import { offerSchema } from "./offers";
import { reviewSchema } from "./ratings";
import { shipmentSchema } from "./shipments";
import { supplierSchema } from "./suppliers";
import { customerRecordSchema } from "./customer_record";
import { z } from "zod";

export const categories = [
  "Restorative",
  "Instruments",
  "Endodontics",
  "Disposables",
  "Equipment",
  "Orthodontics",
  "Impression",
  "Handpieces",
] as const;
export const statuses = ["Published", "Pending", "Rejected", "Hidden"] as const;
export { stages } from "./stages";
import { photoSetSchema } from "@shop/core/validation/image";
import { stages } from "./stages";
export type Role = "admin" | "supplier";
export type Category = (typeof categories)[number];
const text = z.string().trim().min(1).max(100);
/**
 * A category the store holds.
 *
 * It was a closed set: the eight names this shop was built with, or an id it minted itself. The
 * storefront now reads its catalogue from the API, whose categories are rows with their own ids
 * (a slug, in the seed), so a store holding them is a store whose products name categories this
 * file never heard of - and the whole snapshot failed to read back, which is the samples plus a
 * "saved data is damaged" bar rather than a shop. A category is an identifier here, not a list.
 */
const categoryId = z.string().trim().min(1).max(60);
/** The page a banner opens: one of the shop's own categories, or a fixed storefront page. */
const bannerTarget = z.union([
  z.enum(categories),
  z.enum(["Packages", "Shop all", "Offers", "Best sellers", "New arrivals"]),
]);
const upload = z
  .string()
  .max(240000)
  .regex(/^data:image\/(webp|jpeg|png);base64,[a-zA-Z0-9+/]+={0,2}$/);
const image = z.union([z.int().min(0).max(11), upload]);
export const bannerSettings = z.object({
  id: bannerId,
  visible: z.boolean(),
  image: upload.optional(),
  photos: photoSetSchema.optional(),
  target: bannerTarget,
  version: z.int().positive(),
});
export type Banner = z.infer<typeof bannerSettings>;
export const defaultBanners = (): Banner[] => [
  { id: "hero", visible: true, target: "Shop all", version: 1 },
  { id: "endo", visible: true, target: "Endodontics", version: 1 },
  { id: "gloves", visible: true, target: "Disposables", version: 1 },
];
const categoryLabel = z.string().trim().min(1).max(45);
export const categorySchema = z.object({
  id: categoryId,
  name: categoryLabel,
  ar: categoryLabel,
  image,
  photos: photoSetSchema.optional(),
  template: categoryLabel,
  listed: z.boolean(),
  version: z.int().nonnegative(),
});
export type CatalogCategory = z.infer<typeof categorySchema>;
export const changeSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("page"),
    page: contentId,
    language: z.enum(languages),
    previous: copySchema,
    copy: copySchema,
  }),
  z.object({ type: z.literal("category"), item: categorySchema }),
]);
export type StoreChange = z.infer<typeof changeSchema>;
export const proposalId = z.string().uuid();
const proposal = z.object({
  id: proposalId,
  change: changeSchema,
  /** The supplier that submitted it. An admin submission publishes without a proposal. */
  author: z.string().trim().min(1).max(64).optional(),
  rejection: z.string().trim().min(1).max(300).optional(),
});
const price = z.int().min(1).max(99999999);
const distinct = (values: string[]) =>
  new Set(values.map((v) => v.toLowerCase())).size === values.length;
const groupSchema = z
  .object({
    name: text.refine(
      (name) => !Object.hasOwn(Object.prototype, name) && name !== "prototype",
    ),
    values: z.array(text).min(1).max(32).refine(distinct),
    initial: text,
  })
  .refine((g) => g.values.includes(g.initial));
export type OptionGroup = z.infer<typeof groupSchema>;
export const optionGroupsSchema = z
  .array(groupSchema)
  .max(8)
  .refine((groups) => distinct(groups.map((g) => g.name)));
export const packSize = z.int().min(2).max(9999);
export const packSchema = z
  .object({ size: packSize, price, original: price.optional() })
  .refine((v) => !v.original || v.original > v.price);
export const deliverySchema = z.object({
  id: z.string().min(1).max(64).optional(),
  label: z.string().trim().max(40).optional(),
  country: text.optional(),
  recipient: text,
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9٠-٩]{7,15}$/),
  city: text,
  district: text,
  address: z.string().trim().min(4).max(200),
  notes: z.string().trim().max(200),
  pin: coordinates.optional(),
});
export type Delivery = z.infer<typeof deliverySchema>;
export const detailsSchema = z.object({
  name: text,
  ar: text.optional(),
  brand: text,
  category: categoryId,
  optionGroups: optionGroupsSchema.optional(),
  image,
  photos: photoSetSchema.optional(),
  price,
  original: price.optional(),
  pack: packSchema.optional(),
  stock: z.int().min(0).max(9999),
});
const product = detailsSchema.extend({
  /**
   * The shop has no photo for this listing. Additive and optional: a product the store generated
   * always has one, and a listing read from the API carries storage keys the storefront cannot
   * load, so it says so instead of taking a sample photo that is a different product.
   */
  photoMissing: z.boolean().optional(),
  /** What the shop says about this listing, in each language it was written in. */
  description: z.string().trim().max(4000).optional(),
  descriptionAr: z.string().trim().max(4000).optional(),
  id: text,
  version: z.int(),
  /** When the listing was added, for "newest" ordering. Optional so stored rows still parse. */
  addedAt: z.iso.datetime().optional(),
  /** Catalogue facts the marketplace owns; the commercial numbers live in the offers. */
  specs: z.array(z.string().trim().min(1).max(120)).optional(),
  offers: z.array(offerSchema).optional(),
  owner: z.enum(["admin", "supplier"]),
  status: z.enum(statuses),
  note: z.string().max(300).optional(),
  sales: z.int().nonnegative(),
});
const line = z.object({
  packSize: packSize.optional(),
  /** The offer a cart line is keyed by; `id` stays for older saved carts. */
  offerId: text.optional(),
  /** Set when the line is a bundle: the bundle is the purchasable unit. */
  bundleId: text.optional(),
  id: text,
  options: z.record(text, text).optional(),
  quantity: z.int().positive().max(9999),
});
/** One entry on a personal purchasing list: a product, an optional offer, and a quantity. */
export const listItemSchema = z.object({
  id: text,
  offerId: text.optional(),
  options: z.record(text, text).optional(),
  packSize: packSize.optional(),
  quantity: z.int().min(1).max(9999),
});
export type ListItem = z.infer<typeof listItemSchema>;
/** A person's own named list. Personal by design: no owner, no sharing, no approval. */
export const purchasingListSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(60),
  createdAt: z.iso.datetime(),
  items: z.array(listItemSchema).max(200),
});
export type PurchasingList = z.infer<typeof purchasingListSchema>;
/**
 * The customer-service actions a person can take on an order: cancel it inside its own window,
 * ask to return a delivered line, or report a problem. Each one is a case with a reference and
 * a date, so a person and a member of staff are talking about the same thing.
 */
export const caseKinds = ["cancel", "return", "complaint"] as const;
export type CaseKind = (typeof caseKinds)[number];
export const supportCaseSchema = z.object({
  kind: z.enum(caseKinds),
  /** The reference the person is given, e.g. SR-1049-1. */
  ref: z.string().trim().min(1).max(40),
  at: z.iso.datetime(),
  /** The returned line's SKU, so a return case can show that return's own status. */
  sku: z.string().trim().min(1).max(100).optional(),
  note: z.string().trim().min(1).max(200).optional(),
});
export type SupportCase = z.infer<typeof supportCaseSchema>;
const order = z.object({
  id: text,
  /**
   * The number the buyer reads to a person on the phone, writes on a delivery note or quotes in
   * an email. The id is a database key: it is the route, never the label.
   */
  number: z.string().trim().min(1).max(40).optional(),
  date: text,
  /** Independent per-supplier shipments. `stage` and `items` remain the order-level view. */
  shipments: z.array(shipmentSchema).optional(),
  stage: z.enum(stages),
  /**
   * When the customer cancelled the order inside the 30-minute window. The stage stays where it
   * stopped, because the shipments never moved; this is what says the order is not going out.
   */
  cancelledAt: z.iso.datetime().optional(),
  /** Every cancel, return request and complaint taken on this order, newest last. */
  cases: z.array(supportCaseSchema).default([]),
  /**
   * Who placed it, when the storefront had a session. The demo store is one shopper's, so this
   * is what lets an order be found from the account afterwards; a guest order placed before
   * sign-in carries the person who signed in at the payment step.
   */
  placedBy: z
    .object({ id: text, name: text, ar: text.optional(), phone: text.optional() })
    .optional(),
  deliveryFee: z.int().nonnegative().optional(),
  /** The district's delivery fee, charged once for the address the buyer chose. */
  districtFee: z.int().nonnegative().optional(),
  /** What the order came to - lines, delivery and district fee - recorded when it was placed. */
  grandTotal: z.int().nonnegative().optional(),
  delivery: deliverySchema.optional(),
  shippedAt: z.iso.datetime().optional(),
  deliveredAt: z.iso.datetime().optional(),
  receivedAt: z.iso.datetime().optional(),
  items: z
    .array(
      line.extend({
        owner: z.enum(["admin", "supplier"]).optional(),
        name: text,
        ar: text.optional(),
        image,
        /**
         * The listing this line came from had no photo the storefront can load, so the line draws
         * the same empty frame the catalogue draws instead of the sample sheet's first cell -
         * which is a photograph of a different product.
         */
        photoMissing: z.boolean().optional(),
        price,
      }),
    )
    .nonempty(),
});
const settings = z.object({
  submissions: z.boolean(),
  review: z.boolean(),
  /**
   * Whether one cart may hold items from more than one supplier. On by default because the
   * marketplace is built around four suppliers; the admin can turn it off.
   */
  multiSupplierCart: z.boolean().default(true),
});
export const shopSchema = z
  .object({
    banners: z
      .array(bannerSettings)
      .refine(
        (rows) =>
          new Set(rows.map((r) => r.id)).size === rows.length &&
          bannerIds.every((id) => rows.some((b) => b.id === id)),
      )
      .default(defaultBanners),
    suppliers: z.array(supplierSchema).optional(),
    /**
     * The shop's own fields on a customer: their status and a staff note. Everything else about
     * a customer is derived from their orders; see domain/customers.ts.
     */
    customers: z.array(customerRecordSchema).default([]),
    zones: zonesSchema.default(sampleZones),
    addresses: z.array(deliverySchema).default([]),
    delivery: deliverySchema.optional(),
    categories: z.array(categorySchema).min(1),
    proposals: z.array(proposal),
    pages: pagesSchema,
    /** The home page the admin composes: which rows show, in what order, and what is in them. */
    home: homeSchema.default(() => defaultHome()),
    accent: z.enum(accents),
    products: z.array(product),
    /** Reviews of delivered lines; see domain/ratings.ts. */
    reviews: z.array(reviewSchema).default([]),
    /** Sellable sets of several products; see domain/bundles.ts. */
    bundles: z.array(bundleSchema).optional(),
    orders: z.array(order),
    settings,
    cart: z.array(line),
    saved: z.array(text),
    /** The person's own purchasing lists; personal, never shared or approved. */
    lists: z.array(purchasingListSchema).default([]),
    /** Sellers this shopper follows; a shopper following a seller, not a seller's list. */
    followedSuppliers: z.array(text).default([]),
    /** Products this shopper opened, newest first, for the home page rows. */
    recentlyViewed: z.array(text).default([]),
  })
  .refine((shop) => {
    const ids = new Set(shop.categories.map((c) => c.id));
    return (
      ids.size === shop.categories.length &&
      shop.banners.every((b) => !!shop.pages[b.id]) &&
      shop.banners.every(
        (b) =>
          !b.target.startsWith("cat-") ||
          ids.has(b.target as CatalogCategory["id"]),
      ) &&
      shop.cart.every(
        (line) =>
          shop.products.some((p) => p.id === line.id) ||
          (shop.bundles ?? []).some((bundle) => bundle.id === line.id),
      ) &&
      shop.products.every((p) => ids.has(p.category)) &&
      (shop.bundles ?? []).every((bundle) => {
        const offers = shop.products.flatMap((product) =>
          (product.offers ?? []).map((offer) => ({
            id: offer.id,
            productId: offer.productId,
            supplier: offer.supplier,
            stock: offer.stock,
            status: offer.status,
          })),
        );
        return (
          bundleProblems(bundle, { bundles: shop.bundles ?? [], offers }).length === 0
        );
      }) &&
      (() => {
        const registered = new Set(
          (shop.suppliers ?? []).map((supplier) => supplier.id),
        );
        if (!registered.size) return true;
        const offers = shop.products.flatMap((product) => product.offers ?? []);
        const shipments = shop.orders.flatMap((order) => order.shipments ?? []);
        return (
          offers.every((offer) => registered.has(offer.supplier)) &&
          shipments.every(
            (shipment) =>
              registered.has(shipment.supplier) &&
              shipment.items.every((item) => registered.has(item.supplier)),
          )
        );
      })()
    );
  });
export type Shop = z.infer<typeof shopSchema>;
export type Product = z.infer<typeof product>;
export type Details = z.infer<typeof detailsSchema>;
export type Order = z.infer<typeof order>;
export type Version = Pick<Product, "id" | "version">;
export function parsePrice(value: string) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return 0;
  const [units, cents = ""] = value.split(".");
  return Number(units) * 100 + Number(cents.padEnd(2, "0"));
}
export function deliveryBook(shop: Shop) {
  return shop.delivery ? [shop.delivery, ...shop.addresses] : shop.addresses;
}
export const nextOrderId = (shop: Shop) => {
  // Imported orders carry ids like K-2048, so the next number comes from the highest numeric
  // id rather than from whatever happens to be first.
  const highest = shop.orders.reduce((max, order) => {
    const value = Number(order.id);
    return Number.isFinite(value) && value > max ? value : max;
  }, 1000);
  return String(highest + 1);
};
export const total = (items: { price: number; quantity: number }[]) =>
  items.reduce((sum, item) => sum + item.price * item.quantity, 0);
/**
 * What an order was worth: the total it recorded, or - for an order placed before totals were
 * recorded - the parts it was priced from, which is exactly how it was charged.
 *
 * This is the one place that knows how to add an old order up. Delete the fallback once every
 * order in the database carries a recorded total.
 */
export const orderTotal = (order: Order): number =>
  order.grandTotal ??
  (total(order.items) + (order.deliveryFee ?? 0) + (order.districtFee ?? 0));
export const available = (p: Product) =>
  p.status === "Published" && p.stock > 0;
export const nextStage = (stage: Order["stage"]): Order["stage"] | undefined =>
  stages[stages.indexOf(stage) + 1];
