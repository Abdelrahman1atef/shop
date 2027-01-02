import { quote, zoneSchema, zonesSchema, type Zone } from "../domain/delivery";
import {
  bundleAvailable,
  bundleById,
  bundleProblemKey,
  bundleProblems,
  bundleSchema,
  bundleStock,
  type Bundle,
} from "../domain/bundles";
import { offerId } from "../domain/offers";
import {
  homeSectionSchema,
  type HomeSection,
  type HomeSectionId,
} from "../domain/home";
import { listCartLines, listKey, purchasingListSchema } from "../domain/lists";
import { afterVisit } from "../domain/recent";
import { aggregateStage, type Shipment } from "../domain/shipments";
import {
  activeSupplierId,
  defaultSuppliers,
  supplierOpen,
  supplierSchema,
  type Supplier,
  type SupplierId,
  type SupplierStatus,
} from "../domain/suppliers";
import {
  blockedPhone,
  customerRecordSchema,
  phoneKey,
  type CustomerStatus,
} from "../domain/customers";
import { CANCEL_WINDOW_MINUTES, supportCaseRef } from "../domain/order_service";
import { ownsOrder } from "../domain/ownership";
import { deliveredLine, reviewedLine } from "../domain/ratings";
import {
  selectionStock,
  variantSignature,
} from "../domain/availability";
import { supplierForOwner } from "./migration/mappings";
import {
  customBannerId,
  bannerCopy,
  accents,
  bannerSchema,
  isPage,
  type Accent,
} from "../domain/content";
import {
  changeSchema,
  bannerSettings,
  deliverySchema,
  deliveryBook,
  type Delivery,
  type Banner,
  proposalId,
  type StoreChange,
  available,
  detailsSchema,
  nextOrderId,
  nextStage,
  total,
  type Shop,
  type Version,
  type Details,
  type Role,
  type Order,
  type Product,
} from "../domain/shop";
import {
  cartCount,
  defaults,
  lineKey,
  validOptions,
  configuredName,
  type Selection,
} from "../domain/options";
export type Action =
  | (StoreChange & { role: Role; requestId?: string; supplier?: string })
  | { type: "decideChange"; role: "admin"; id: string; rejection?: string }
  | { type: "dismissChange"; role: "supplier"; id: string }
  | { type: "moveCategory"; role: "admin"; id: string; step: 1 | -1 }
  | {
      /** Saves one row of the storefront home page: its visibility, heading, size and content. */
      type: "homeSection";
      role: "admin";
      section: HomeSection;
    }
  | {
      /** Reorders the home page rows; the order in the shop is the order on the page. */
      type: "moveHomeSection";
      role: "admin";
      id: HomeSectionId;
      step: 1 | -1;
    }
  | { type: "accent"; value: Accent }
  | { type: "save"; role: Role; data: Details; existing?: Version }
  | { type: "review"; role: Role; target: Version; approve: boolean; note?: string }
  | { type: "visibility"; role: Role; target: Version }
  | { type: "setting"; role: Role; key: keyof Shop["settings"]; value: boolean }
  | {
    /**
     * Replaces the catalogue with the one the API serves. The store's own product list is the
     * single notion of "the catalogue" - cart, favourites, lists, reorder and checkout all
     * resolve against it - so a storefront reading the API puts the API's listings here rather
     * than standing a second catalogue beside it.
     */
    type: "catalogue";
    products: Product[];
    categories?: Shop["categories"];
    /** The sellers the catalogue names, so the book is the API's and never the demo's. */
    suppliers?: Shop["suppliers"];
  }
  | {
    /**
     * Empties the cart after an order has been placed. The demo store's own checkout command
     * empties it as part of writing the order; an order placed on the API needs the same step
     * asked for on its own.
     */
    type: "cartClear";
  }
  | {
    /**
     * The sellers a product read named, with their terms. Merged by id: a grid card knows the
     * seller's name and a product page knows its preparation time and return window, so the book
     * fills in as the buyer reads rather than being guessed once at boot.
     */
    type: "suppliers";
    rows: Shop["suppliers"];
  }
  | {
    /**
     * The full record a product page read, folded into the store's list for the same id.
     *
     * The grid's cards carry one offer each - the cheapest seller's - so the store knows a single
     * listing per product. A page that reads the product itself knows every seller's offer, every
     * option group and every stock. Without folding that back, the page could display a seller's
     * offer the cart then refused, which is a buy button that does nothing and says why only after
     * the buyer presses it.
     */
    type: "product";
    product: Product;
  }
  | { type: "favorite"; id: string }
  | { type: "follow"; supplier: string }
  | { type: "view"; id: string }
  | {
      /**
       * Saves or removes a bundle. A bundle is its own sellable unit, so it is authored on its own
       * rather than through a product: the same shape as a product save, with the same ownership
       * rule — a supplier writes only its own, the admin writes any.
       */
      type: "bundle";
      role: Role;
      /** The supplier workspace acting; ignored for the admin. */
      supplier?: string;
      bundle: Bundle;
      remove?: boolean;
    }
  | { type: "zone"; role: "admin"; zone: Zone }
  | {
      /** The commercial terms a supplier publishes: preparation time, return window, policy. */
      type: "supplier";
      role: "admin";
      supplier: Supplier;
    }
  | {
      /**
       * Suspends or resumes a supplier. Suspending takes the supplier's published offers off the
       * shelf and records which ones it took, so resuming puts back exactly those.
       */
      type: "supplierStatus";
      role: "admin";
      supplier: SupplierId;
      status: SupplierStatus;
    }
  | {
      /**
       * The shop's own fields on a customer: their status and an internal note. Everything else
       * about a customer is their orders, so there is nothing else to write.
       */
      type: "customer";
      role: "admin";
      phone: string;
      status?: CustomerStatus;
      note?: string;
      /** When the change was made, from the screen that made it. */
      at: string;
    }
  | {
      type: "newBanner";
      role: "admin";
      banner: Banner;
      copy: Shop["pages"]["hero"];
    }
  | { type: "banner"; role: "admin"; banner: Banner; step?: 1 | -1 }
  | {
      type: "quantity";
      /** The offer the customer picked; without it the product's first offer is used. */
      offerId?: string;
      /** Set when the customer is adding a bundle rather than a single product. */
      bundleId?: string;
      packSize?: number;
      id: string;
      value: number;
      options?: Selection;
    }
  | { type: "listCreate"; id: string; name: string }
  | { type: "listRename"; id: string; name: string }
  | { type: "listDelete"; id: string }
  | {
      type: "listAdd";
      listId: string;
      id: string;
      offerId?: string;
      options?: Selection;
      packSize?: number;
      quantity?: number;
    }
  | { type: "listQuantity"; listId: string; key: string; quantity: number }
  | { type: "listRemove"; listId: string; key: string }
  | { type: "listToCart"; listId: string }
  | {
      /**
       * Buys a set of already-purchased lines again. Each line names the exact offer that was
       * bought, and a line whose offer is gone is skipped rather than filled from another seller.
       */
      type: "reorder";
      lines: {
        id: string;
        bundleId?: string;
        offerId?: string;
        options?: Selection;
        packSize?: number;
        quantity: number;
      }[];
    }
  | {
      type: "checkout";
      date: string;
      delivery: Delivery;
      remember: boolean;
      expectedFee?: number;
      /** The signed-in person, when there is one; the order keeps it so it can be found later. */
      placedBy?: { id: string; name: string; ar?: string; phone?: string };
    }
  | {
      type: "delivery";
      delivery?: Delivery;
      remove?: string;
      makeDefault?: string;
    }
  | { type: "receive"; id: string; date: string }
  | {
      /**
       * The customer cancels their own order, inside the window the store publishes. It is a
       * customer action and carries no role: the storefront has no identity to check, and the
       * window and the stage are the whole of the rule.
       */
      type: "cancel";
      id: string;
      date: string;
      /** Who is asking. An admin may cancel any order; a customer only their own. */
      actor?: { phone?: string; admin?: boolean };
    }
  | {
      /**
       * The customer asks to return one line of a delivered shipment. It is the same request the
       * staff `return` command records, with the supplier's own window and policy still deciding
       * it, and without a role because the person asking is the customer.
       */
      type: "returnRequest";
      orderId: string;
      offerId: string;
      quantity: number;
      reason: string;
      date: string;
      /** Who is asking. An admin may ask on any order; a customer only their own. */
      actor?: { phone?: string; admin?: boolean };
    }
  | {
      /**
       * The buyer rates one line of one delivered order. It carries no role: the storefront has no
       * identity to check, and delivery is the whole of the rule. One review per line.
       */
      type: "rate";
      orderId: string;
      offerId: string;
      rating: number;
      text?: string;
      date: string;
    }
  | {
      /** The customer reports a problem with an order. It opens a case; it decides nothing. */
      type: "complaint";
      orderId: string;
      note: string;
      date: string;
    }
  | {
      type: "returnStatus";
      role: "admin" | "supplier";
      supplier: SupplierId;
      orderId: string;
      offerId: string;
      sku: string;
      at: string;
      status: "Accepted" | "Rejected" | "Received";
    }
  | {
      type: "return";
      role: "admin" | "supplier";
      /** The supplier the acting workspace belongs to; admin acts on any shipment. */
      supplier: SupplierId;
      orderId: string;
      offerId: string;
      quantity: number;
      reason: string;
      date: string;
    }
  | {
      /** Moves one supplier's shipment; the order stage follows its least advanced shipment. */
      type: "advanceShipment";
      role: "admin" | "supplier";
      supplier: SupplierId;
      date: string;
      id: string;
      stage: Order["stage"];
    }
  | {
      type: "advance";
      role: "admin";
      date: string;
      id: string;
      stage: Order["stage"];
    };

export class ShopError extends Error {}
function check(
  test: unknown,
  message = "This item changed. Please reopen it.",
): asserts test {
  if (!test) throw new ShopError(message);
}
function validTime(date: string, previous: string) {
  return (
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString() === date &&
    Date.parse(date) >= Date.parse(previous)
  );
}
/**
 * The product's own fields are the catalogue's; the commercial numbers belong to the offer the
 * acting supplier sells under. Keeping them in step in one place is what stops two truths.
 */
function syncPrimaryOffer(product: Product, actingSupplier?: SupplierId) {
  const supplier = actingSupplier ?? supplierForOwner[product.owner];
  const offer = (product.offers ?? []).find(
    (candidate) => candidate.supplier === supplier,
  );
  if (!offer) return;
  offer.price = product.price;
  offer.original = product.original;
  offer.stock = product.stock;
  offer.packSize = product.pack?.size;
  offer.status = product.status;
  offer.version = product.version;
}
function find(shop: Shop, target: Version) {
  const p = shop.products.find((p) => p.id === target.id);
  check(p && p.version === target.version);
  return p;
}
function publishChange(state: Shop, change: StoreChange, publish: boolean) {
  if (change.type === "page") {
    check(state.pages[change.page]);
    const existing = state.pages[change.page][change.language];
    check(
      existing.title === change.previous.title &&
        existing.intro === change.previous.intro &&
        existing.body === change.previous.body,
      "This page changed. Reload the saved text to continue.",
    );
    check(
      isPage(change.page) || bannerSchema.safeParse(change.copy).success,
      "Complete all page fields.",
    );
    if (publish) state.pages[change.page][change.language] = change.copy;
    return;
  }
  const item = change.item;
  const current = state.categories.find((c) => c.id === item.id);
  check(
    current
      ? current.version === item.version
      : item.version === 0 && item.id.startsWith("cat-"),
  );
  // A category is created with a real photo, never with one of the bundled sample images.
  check(
    item.version > 0 || typeof item.image === "string",
    "Add an image for this category.",
  );
  check(
    !state.categories.some(
      (c) =>
        c.id !== item.id &&
        (c.name.toLowerCase() === item.name.toLowerCase() ||
          c.ar.toLowerCase() === item.ar.toLowerCase()),
    ),
    "A category with this name already exists.",
  );
  if (publish) {
    const updated = { ...item, version: item.version + 1 };
    if (current) Object.assign(current, updated);
    else state.categories.push(updated);
  }
}
/**
 * Puts back the units a cancelled order took off the shelf. A single line gave up product stock and
 * its offer's stock and added to the product's sales; a bundle line gave up its components' offers
 * and nothing else, because the bundle has no stock of its own.
 */
function restock(state: Shop, order: Order) {
  const shipped = (order.shipments ?? []).flatMap((shipment) =>
    shipment.items.map((item) => ({
      productId: item.productId,
      offerId: item.offerId,
      units: item.quantity * (item.packSize ?? 1),
      quantity: item.quantity,
      components: item.components,
    })),
  );
  // An order written before shipments carried only its own lines, and those are all there is.
  const rows = shipped.length
    ? shipped
    : order.items.map((item) => ({
        productId: item.id,
        offerId: item.offerId,
        units: item.quantity * (item.packSize ?? 1),
        quantity: item.quantity,
        components: undefined,
      }));
  for (const row of rows) {
    if (row.components?.length) {
      for (const component of row.components) {
        const product = state.products.find((candidate) =>
          (candidate.offers ?? []).some((offer) => offer.id === component.offerId),
        );
        const offer = product?.offers?.find(
          (candidate) => candidate.id === component.offerId,
        );
        if (!product || !offer) continue;
        offer.stock += component.quantity * row.quantity;
        offer.version++;
        // The product's legacy stock mirrors its own supplier's offer, never another's.
        const primary = product.offers?.find(
          (candidate) => candidate.supplier === supplierForOwner[product.owner],
        );
        if (primary) product.stock = primary.stock;
        product.version++;
      }
      continue;
    }
    const product = state.products.find(
      (candidate) => candidate.id === row.productId,
    );
    if (!product) continue;
    product.stock += row.units;
    product.sales = Math.max(0, product.sales - row.units);
    product.version++;
    const offer = product.offers?.find(
      (candidate) => candidate.id === row.offerId,
    );
    if (offer) {
      offer.stock += row.units;
      offer.version++;
    }
  }
}
/**
 * Records a return request against one line of one shipment, and the case that goes with it.
 *
 * The staff `return` command and the customer's `returnRequest` reach the same rules through this
 * function: the shipment has to be delivered, the supplier's own window decides, the quantity has
 * to be left to return, and a reason has to be given. `guard` is where the staff commands check
 * that the shipment is theirs; the customer has no supplier to check and passes nothing.
 */
function addReturn(
  state: Shop,
  input: {
    orderId: string;
    offerId: string;
    quantity: number;
    reason: string;
    date: string;
  },
  guard?: (shipment: Shipment) => void,
) {
  const order = state.orders.find((candidate) => candidate.id === input.orderId);
  check(order, "Order not found.");
  check(!order.cancelledAt, "This order was cancelled.");
  const shipments = order.shipments ?? [];
  const shipment = shipments.find((candidate) =>
    candidate.items.some((item) => item.offerId === input.offerId),
  );
  check(shipment, "This line is not on the order.");
  guard?.(shipment);
  check(shipment.stage === "Delivered", "Returns open after delivery.");
  const item = shipment.items.find(
    (candidate) => candidate.offerId === input.offerId,
  )!;
  const supplier = (state.suppliers ?? defaultSuppliers()).find(
    (candidate) => candidate.id === shipment.supplier,
  );
  const window = supplier?.returnWindowDays ?? 14;
  const delivered = Date.parse(shipment.deliveredAt ?? order.date);
  const at = Date.parse(input.date);
  // The window opens at delivery and closes after the supplier's days; a return dated before
  // delivery is refused rather than counted inside the window.
  check(at >= delivered, "A return cannot be dated before the shipment was delivered.");
  check(
    at - delivered <= window * 24 * 60 * 60 * 1000,
    "The return window for this shipment has closed.",
  );
  const already = shipment.returns
    .filter((entry) => entry.sku === item.sku && entry.status !== "Rejected")
    .reduce((sum, entry) => sum + entry.quantity, 0);
  check(
    Number.isInteger(input.quantity) &&
      input.quantity > 0 &&
      input.quantity <= item.quantity - already,
    "Check the return quantity.",
  );
  check(input.reason.trim().length >= 3, "Add a reason for the return.");
  shipment.returns = [
    ...shipment.returns,
    {
      sku: item.sku,
      quantity: input.quantity,
      reason: input.reason.trim(),
      status: "Requested",
      at: input.date,
    },
  ];
  order.cases = [
    ...(order.cases ?? []),
    {
      kind: "return",
      ref: supportCaseRef(order, "return"),
      at: input.date,
      sku: item.sku,
    },
  ];
}
function saveLocation(state: Shop, delivery: Delivery) {
  const entry = { ...delivery, id: delivery.id ?? "legacy" };
  if (!state.delivery || state.delivery.id === entry.id) state.delivery = entry;
  else
    state.addresses = [
      entry,
      ...state.addresses.filter((a) => a.id !== entry.id),
    ];
}
/**
 * Adds already-chosen lines to the cart: the exact offer each line names, clamped to the stock that
 * is left, and still one supplier per cart unless the admin allows mixing. A line whose offer
 * cannot be bought is skipped rather than replaced, which is what keeps "buy this again" and "add
 * this list" from quietly buying a different seller's listing.
 *
 * `firstOffer` is for a caller that means "this product" rather than "this listing": a personal
 * list entry saved without a supplier resolves to the product's first offer.
 */
type PurchasedLine = {
  id: string;
  bundleId?: string;
  offerId?: string;
  options?: Selection;
  packSize?: number;
  quantity: number;
};

function addPurchasedLines(
  state: Shop,
  lines: PurchasedLine[],
  { firstOffer = false }: { firstOffer?: boolean } = {},
) {
  const { products, cart, settings } = state;
  const index = {
    bundles: state.bundles ?? [],
    offers: products.flatMap((product) =>
      (product.offers ?? []).map((offer) => ({
        id: offer.id,
        productId: offer.productId,
        supplier: offer.supplier,
        stock: offer.stock,
        status: offer.status,
      })),
    ),
  };
  const suppliers = new Set(
    cart.map((item) =>
      item.bundleId
        ? bundleById(state.bundles ?? [], item.bundleId)?.supplier
        : products
            .find((candidate) => candidate.id === item.id)
            ?.offers?.find((offer) => offer.id === item.offerId)?.supplier,
    ),
  );
  for (const line of lines) {
    const quantity = Math.max(1, Math.floor(line.quantity));
    if (line.bundleId) {
      const kit = bundleById(state.bundles ?? [], line.bundleId);
      if (!kit || !bundleAvailable(kit, index)) continue;
      if (!settings.multiSupplierCart && suppliers.size > 0 && !suppliers.has(kit.supplier))
        continue;
      const room = bundleStock(kit, index);
      const existing = cart.find((item) => item.bundleId === kit.id);
      const value = Math.min((existing?.quantity ?? 0) + quantity, room);
      if (value <= 0) continue;
      if (existing) existing.quantity = value;
      else cart.push({ id: kit.id, bundleId: kit.id, quantity: value });
      suppliers.add(kit.supplier);
      continue;
    }
    const product = products.find((candidate) => candidate.id === line.id);
    const offer = line.offerId
      ? product?.offers?.find((candidate) => candidate.id === line.offerId)
      : firstOffer
        ? product?.offers?.[0]
        : undefined;
    if (!product || !offer) continue;
    if (offer.status !== "Published" || offer.stock <= 0) continue;
    const options = line.options ?? defaults(product);
    if (!validOptions(product, options)) continue;
    if (line.packSize !== undefined && product.pack?.size !== line.packSize) continue;
    if (!settings.multiSupplierCart && suppliers.size > 0 && !suppliers.has(offer.supplier))
      continue;
    const key = lineKey(line.id, options, line.packSize, offer.id);
    const existing = cart.find(
      (item) =>
        item.id === line.id &&
        lineKey(item.id, item.options ?? defaults(product), item.packSize, item.offerId) === key,
    );
    const size = line.packSize ?? 1;
    const used = cartCount(cart, line.id) - (existing?.quantity ?? 0) * size;
    const room = Math.max(0, Math.floor((offer.stock - used) / size));
    const value = (existing?.quantity ?? 0) + Math.min(quantity, room);
    if (value <= 0) continue;
    if (existing) Object.assign(existing, { quantity: value, options, offerId: offer.id });
    else
      cart.push({
        id: line.id,
        quantity: value,
        options,
        packSize: line.packSize,
        offerId: offer.id,
      });
    suppliers.add(offer.supplier);
  }
}

export function apply(current: Shop, action: Action): Shop {
  const state = structuredClone(current);
  const { products, settings, cart } = state;
  switch (action.type) {
    case "page":
    case "category": {
      const supplier = action.role === "supplier";
      check(supplier || action.role === "admin");
      check(
        !supplier || settings.submissions,
        "Supplier submissions are paused.",
      );
      const result = changeSchema.safeParse(action);
      check(
        result.success,
        action.type === "page"
          ? "Complete all page fields."
          : "Check the category details.",
      );
      const change = result.data;
      const review = supplier && settings.review;
      if (supplier) {
        check(
          !state.proposals.some(
            (p) =>
              p.id === action.requestId ||
              (!p.rejection &&
                (change.type === "page"
                  ? p.change.type === "page" &&
                    p.change.page === change.page &&
                    p.change.language === change.language
                  : p.change.type === "category" &&
                    (p.change.item.id === change.item.id ||
                      p.change.item.name.toLowerCase() ===
                        change.item.name.toLowerCase() ||
                      p.change.item.ar === change.item.ar))),
          ),
          "A change is already waiting for review.",
        );
      }
      publishChange(state, change, !review);
      if (review) {
        const id = action.requestId;
        check(id && proposalId.safeParse(id).success);
        state.proposals.unshift({ id, change, author: action.supplier });
      }
      break;
    }
    case "decideChange": {
      const proposal = state.proposals.find((p) => p.id === action.id);
      check(action.role === "admin" && proposal && !proposal.rejection);
      if (action.rejection !== undefined) {
        const reason = action.rejection.trim();
        check(reason && reason.length <= 300);
        proposal.rejection = reason;
      } else {
        publishChange(state, proposal.change, true);
        state.proposals = state.proposals.filter((p) => p.id !== action.id);
      }
      break;
    }
    case "dismissChange":
      check(
        action.role === "supplier" &&
          state.proposals.some((p) => p.id === action.id && p.rejection),
      );
      state.proposals = state.proposals.filter((p) => p.id !== action.id);
      break;
    case "moveCategory": {
      const from = state.categories.findIndex((c) => c.id === action.id);
      const to = from + action.step;
      check(
        action.role === "admin" &&
          from >= 0 &&
          to >= 0 &&
          to < state.categories.length,
      );
      const [category] = state.categories.splice(from, 1);
      state.categories.splice(to, 0, category);
      break;
    }
    case "homeSection": {
      check(action.role === "admin", "Only an admin can change the home page.");
      const result = homeSectionSchema.safeParse(action.section);
      check(result.success, "Check the home page row.");
      const section = result.data;
      const index = state.home.sections.findIndex((row) => row.id === section.id);
      check(index >= 0, "This row is no longer on the home page.");
      check(
        state.home.sections[index].version === section.version,
        "This row changed. Reload it to continue.",
      );
      // A picked category or product has to exist; a stale pick is refused rather than stored
      // and quietly dropped at render time.
      check(
        section.categories.every((id) =>
          state.categories.some((category) => category.id === id),
        ),
        "Check the categories on this row.",
      );
      check(
        section.products.every((id) =>
          state.products.some((product) => product.id === id),
        ),
        "Check the products on this row.",
      );
      state.home.sections[index] = { ...section, version: section.version + 1 };
      break;
    }
    case "moveHomeSection": {
      check(action.role === "admin", "Only an admin can change the home page.");
      const index = state.home.sections.findIndex((row) => row.id === action.id);
      const to = index + action.step;
      check(index >= 0 && to >= 0 && to < state.home.sections.length);
      const [row] = state.home.sections.splice(index, 1);
      state.home.sections.splice(to, 0, row);
      break;
    }
    case "supplier": {
      check(action.role === "admin", "Only an admin can change supplier terms.");
      const result = supplierSchema.safeParse(action.supplier);
      check(result.success, "Check the supplier terms.");
      const supplier = result.data;
      const index = (state.suppliers ?? defaultSuppliers()).findIndex(
        (row) => row.id === supplier.id,
      );
      check(index >= 0, "This supplier is no longer here.");
      const suppliers = [...(state.suppliers ?? defaultSuppliers())];
      suppliers[index] = supplier;
      state.suppliers = suppliers;
      break;
    }
    case "supplierStatus": {
      check(action.role === "admin", "Only an admin can suspend a supplier.");
      const suppliers = [...(state.suppliers ?? defaultSuppliers())];
      const index = suppliers.findIndex((row) => row.id === action.supplier);
      check(index >= 0, "This supplier is no longer here.");
      const supplier = { ...suppliers[index]! };
      const offers = products
        .flatMap((product) => product.offers ?? [])
        .filter((offer) => offer.supplier === supplier.id);
      if (action.status === "suspended") {
        check(supplier.status !== "suspended", "This supplier is already suspended.");
        const taken: string[] = [];
        for (const offer of offers) {
          if (offer.status !== "Published") continue;
          taken.push(offer.id);
          offer.status = "Hidden";
          offer.version++;
        }
        supplier.status = "suspended";
        supplier.suspendedOffers = taken;
      } else {
        check(supplier.status === "suspended", "This supplier is not suspended.");
        const restore = new Set(supplier.suspendedOffers ?? []);
        for (const offer of offers) {
          // Only what the suspension took goes back: an offer that was hidden before it stays
          // hidden, which is why the ids are recorded rather than guessed at from the status.
          if (!restore.has(offer.id) || offer.status !== "Hidden") continue;
          offer.status = "Published";
          offer.version++;
        }
        supplier.status = "active";
        supplier.suspendedOffers = undefined;
      }
      suppliers[index] = supplier;
      state.suppliers = suppliers;
      break;
    }
    case "customer": {
      check(action.role === "admin", "Only an admin can change a customer.");
      const phone = phoneKey(action.phone);
      check(phone, "Choose a customer first.");
      // A record is only kept for someone who has ordered here: the orders are the customer.
      check(
        state.orders.some(
          (order) => phoneKey(order.delivery?.phone ?? "") === phone,
        ),
        "This customer has no orders here.",
      );
      const rows = [...(state.customers ?? [])];
      const index = rows.findIndex((row) => row.phone === phone);
      const current = rows[index] ?? { phone, status: "active" as const, note: "" };
      const result = customerRecordSchema.safeParse({
        ...current,
        status: action.status ?? current.status,
        note: action.note ?? current.note,
        updatedAt: action.at,
      });
      check(result.success, "Check the customer note.");
      if (index >= 0) rows[index] = result.data;
      else rows.push(result.data);
      state.customers = rows;
      break;
    }
    case "zone": {
      const result = zoneSchema.safeParse(action.zone);
      check(
        action.role === "admin" && result.success,
        "Check your delivery zone.",
      );
      const zone = result.data;
      const old = state.zones.find((z) => z.id === zone.id);
      check(
        old
          ? old.version === zone.version && old.parent === zone.parent
          : zone.version === 0,
      );
      const saved = { ...zone, version: zone.version + 1 };
      if (old) {
        // Rebind saved addresses to renamed locations without changing order snapshots.
        for (const address of deliveryBook(state)) {
          const { nation, town, area } = quote(
            state.zones,
            address.country ?? "Egypt",
            address.city,
            address.district,
          );
          if (old.id === nation?.id) address.country = zone.name;
          if (old.id === town?.id)
            address.city = address.city === old.ar ? zone.ar : zone.name;
          if (old.id === area?.id)
            address.district =
              address.district === old.ar ? zone.ar : zone.name;
        }
        Object.assign(old, saved);
      } else state.zones.push(saved);
      check(
        zonesSchema.safeParse(state.zones).success,
        "Check the parent location and use unique names.",
      );
      break;
    }
    case "newBanner": {
      const result = bannerSettings.safeParse(action.banner);
      const copy = bannerCopy.safeParse(action.copy);
      check(
        action.role === "admin" && result.success && copy.success,
        "Complete all page fields.",
      );
      const b = result.data;
      check(
        customBannerId.safeParse(b.id).success &&
          !state.pages[b.id] &&
          b.version === 1,
      );
      check(
        !b.target.startsWith("cat-") ||
          state.categories.some((c) => c.id === b.target),
      );
      state.banners.push(b);
      state.pages[b.id] = copy.data;
      break;
    }
    case "banner": {
      const result = bannerSettings.safeParse(action.banner);
      check(action.role === "admin" && result.success);
      const b = result.data;
      const index = state.banners.findIndex((row) => row.id === b.id);
      check(index >= 0 && state.banners[index].version === b.version);
      check(
        !b.target.startsWith("cat-") ||
          state.categories.some((c) => c.id === b.target),
      );
      const to = index + (action.step ?? 0);
      check(to >= 0 && to < state.banners.length);
      state.banners.splice(index, 1);
      state.banners.splice(to, 0, { ...b, version: b.version + 1 });
      break;
    }
    case "accent":
      check(accents.includes(action.value));
      state.accent = action.value;
      break;
    case "setting": {
      check(action.role === "admin", "Only an admin can change store settings.");
      settings[action.key] = action.value;
      break;
    }
    case "save": {
      const p = action.existing ? find(state, action.existing) : undefined;
      // A supplier edits only its own listing: one that has an offer from it.
      check(
        !p ||
          action.role === "admin" ||
          (p.offers ?? []).some((offer) => offer.supplier === activeSupplierId),
        "This listing belongs to another supplier.",
      );
      const supplier = action.role === "supplier";
      check(
        !supplier || settings.submissions,
        "Supplier submissions are paused.",
      );
      check(
        !supplier || p?.status !== "Hidden",
        "This listing is hidden by the store.",
      );
      check(
        !supplier || settings.review || p?.status !== "Pending",
        "A change is already waiting for review.",
      );
      const result = detailsSchema.safeParse(action.data);
      check(
        result.success &&
          (!result.data.original || result.data.original > result.data.price),
        "Check the product details.",
      );
      const details = result.data;
      // A new listing carries a real photo the seller uploaded; the bundled sample images are
      // not offered anywhere in the editors any more.
      check(
        !!p || typeof details.image === "string",
        "Add a photo for this product.",
      );
      check(
        state.categories.some((c) => c.id === details.category),
        "Check the category details.",
      );
      const status =
        supplier && settings.review
          ? "Pending"
          : p?.status === "Hidden"
            ? "Hidden"
            : "Published";
      check(
        !p ||
          action.role !== "admin" ||
          p.status === "Published" ||
          p.status === "Hidden",
      );
      if (p) {
        // Freeze older cart lines before an edit changes the default selection.
        for (const line of cart)
          if (line.id === p.id && !line.options) line.options = defaults(p);
        Object.assign(p, details, {
          pack: details.pack,
          original: details.original,
          status,
          note: undefined,
          version: p.version + 1,
        });
        syncPrimaryOffer(p, action.role === "supplier" ? activeSupplierId : undefined);
      } else {
        products.unshift({
          ...details,
          id: "D" + (101 + products.length),
          owner: action.role,
          version: 1,
          addedAt: new Date().toISOString(),
          status,
          sales: 0,
          specs: [],
          // A new listing gets its supplier's offer straight away, so the cart and checkout
          // agree on who sells it without waiting for the next migration.
          offers: [
            {
              id: offerId(
                "D" + (101 + products.length),
                supplierForOwner[action.role],
              ),
              productId: "D" + (101 + products.length),
              supplier: supplierForOwner[action.role],
              price: details.price,
              original: details.original,
              stock: details.stock,
              sku: `D${101 + products.length}-${supplierForOwner[action.role].split("-")[0].toUpperCase()}`,
              packSize: details.pack?.size,
              status,
              version: 1,
            },
          ],
        });
      }
      break;
    }
    case "review": {
      check(action.role === "admin", "Only an admin can decide a submission.");
      const p = find(state, action.target);
      check(p.status === "Pending");
      p.status = action.approve ? "Published" : "Rejected";
      p.note = action.approve ? undefined : action.note?.trim();
      p.version++;
      syncPrimaryOffer(p);
      break;
    }
    case "visibility": {
      check(action.role === "admin", "Only an admin can change product visibility.");
      const p = find(state, action.target);
      check(p.status === "Hidden" || p.status === "Published");
      p.status = p.status === "Hidden" ? "Published" : "Hidden";
      p.version++;
      syncPrimaryOffer(p);
      break;
    }
    case "cartClear": {
      state.cart = [];
      break;
    }
    case "product": {
      // A product whose category the store does not hold would fail the snapshot's own check on
      // the next read, so a listing from another catalogue is not folded in.
      if (!state.categories.some((row) => row.id === action.product.category)) break;
      const at = state.products.findIndex((row) => row.id === action.product.id);
      if (at === -1) state.products = [...state.products, action.product];
      else state.products = state.products.map((row, index) => (index === at ? action.product : row));
      break;
    }
    case "suppliers": {
      const book = new Map((state.suppliers ?? []).map((row) => [row.id, row]));
      for (const row of action.rows ?? []) book.set(row.id, row);
      state.suppliers = [...book.values()];
      break;
    }
    case "catalogue": {
      state.products = action.products;
      if (action.categories && action.categories.length) state.categories = action.categories;
      // A line, a favourite or a view whose listing this catalogue does not carry cannot
      // survive the schema's own rule, so it goes with the catalogue it belonged to.
      const listings = new Set([
        ...state.products.map((product) => product.id),
        ...(state.bundles ?? []).map((bundle) => bundle.id),
      ]);
      state.cart = state.cart.filter((line) => listings.has(line.id));
      state.saved = state.saved.filter((id) => listings.has(id));
      state.recentlyViewed = (state.recentlyViewed ?? []).filter((id) => listings.has(id));
      /*
       * The rest of the store's own record is reconciled by the same rule, because the schema
       * checks the parts against each other: a bundle of offers this catalogue does not carry, a
       * list of listings that no longer exist, an order or a review of one, and an offer from a
       * seller the store cannot name all leave a snapshot that will not read back - and a
       * snapshot that will not read back is the samples plus a "damaged" bar, not a store.
       */
      state.lists = (state.lists ?? []).map((list) => ({
        ...list,
        items: list.items.filter((item) => listings.has(item.id)),
      }));
      // An order and a review are about a line that was bought, and the line names a listing: one
      // whose listing this catalogue does not carry cannot be opened, so it goes with it.
      state.orders = state.orders.filter((order) =>
        order.items.every((item) => listings.has(item.id)),
      );
      state.reviews = (state.reviews ?? []).filter((review) => listings.has(review.productId));
      state.bundles = [];
      /*
       * The book is the catalogue's own sellers, not the demo's: an offer from a seller the
       * store cannot name fails the snapshot's own check, and the demo's four sellers are
       * strangers to a catalogue the API supplied.
       */
      state.suppliers = action.suppliers ?? [];
      break;
    }
    case "favorite":
      check(
        products.some((p) => p.id === action.id && p.status === "Published"),
      );
      state.saved = state.saved.includes(action.id)
        ? state.saved.filter((id) => id !== action.id)
        : [action.id, ...state.saved];
      break;
    case "bundle": {
      const acting = action.role === "admin" ? undefined : (action.supplier ?? activeSupplierId);
      const existing = bundleById(state.bundles ?? [], action.bundle.id);
      const owns = (supplier: string) => action.role === "admin" || supplier === acting;
      if (action.remove) {
        check(existing, "This bundle is no longer here.");
        check(owns(existing!.supplier), "This bundle belongs to another supplier.");
        check(
          existing!.version === action.bundle.version,
          "This bundle changed. Reload it to continue.",
        );
        state.bundles = (state.bundles ?? []).filter(
          (bundle) => bundle.id !== existing!.id,
        );
        break;
      }
      // Name the field that is missing rather than one sentence for every failure: an editor that
      // says "check the details" leaves a person guessing which of six fields to look at.
      check(action.bundle.name.trim().length > 0, "Give the bundle a name.");
      check(action.bundle.price > 0, "Set a price for the bundle.");
      check(
        action.bundle.components.length > 0,
        "Add at least one offer to the bundle.",
      );
      const parsed = bundleSchema.safeParse(action.bundle);
      check(parsed.success, "Check the bundle details.");
      const bundle = parsed.data;
      check(owns(bundle.supplier), "This bundle belongs to another supplier.");
      check(
        existing
          ? existing.version === bundle.version
          : bundle.version === 0,
        "This bundle changed. Reload it to continue.",
      );
      check(
        !products.some((product) => product.id === bundle.id),
        "A product already uses this id.",
      );
      const index = {
        bundles: (state.bundles ?? []).filter((row) => row.id !== bundle.id),
        offers: products.flatMap((product) =>
          (product.offers ?? []).map((offer) => ({
            id: offer.id,
            productId: offer.productId,
            supplier: offer.supplier,
            stock: offer.stock,
            status: offer.status,
          })),
        ),
      };
      const problems = bundleProblems(bundle, index);
      check(
        !problems.length,
        bundleProblemKey(problems[0] ?? "Check the bundle details."),
      );
      const saved = { ...bundle, version: (existing?.version ?? 0) + 1 };
      state.bundles = existing
        ? (state.bundles ?? []).map((row) => (row.id === saved.id ? saved : row))
        : [saved, ...(state.bundles ?? [])];
      break;
    }
    case "view": {
      // A visit is a fact about the person, not a claim about the catalogue: an id that is no
      // longer published is simply not recorded.
      if (
        !products.some(
          (product) => product.id === action.id && product.status === "Published",
        )
      )
        break;
      state.recentlyViewed = afterVisit(state.recentlyViewed, action.id);
      break;
    }
    case "follow": {
      check(
        (state.suppliers ?? []).some((supplier) => supplier.id === action.supplier),
        "This supplier is no longer here.",
      );
      state.followedSuppliers = state.followedSuppliers.includes(action.supplier)
        ? state.followedSuppliers.filter((id) => id !== action.supplier)
        : [action.supplier, ...state.followedSuppliers];
      break;
    }
    case "quantity": {
      if (action.bundleId) {
        const kit = (state.bundles ?? []).find(
          (candidate) => candidate.id === action.bundleId,
        );
        const index = {
          bundles: state.bundles ?? [],
          offers: products.flatMap((product) =>
            (product.offers ?? []).map((offer) => ({
              id: offer.id,
              productId: offer.productId,
              supplier: offer.supplier,
              stock: offer.stock,
              status: offer.status,
            })),
          ),
        };
        check(
          kit && bundleAvailable(kit, index),
          "This bundle is not available.",
        );
        const room = bundleStock(kit!, index);
        const inCart = cart
          .filter((item) => item.bundleId === action.bundleId)
          .reduce((sum, item) => sum + item.quantity, 0);
        check(
          action.value === 0 ||
            (Number.isInteger(action.value) &&
              action.value > 0 &&
              inCart + action.value <= room),
          "Check the available quantity.",
        );
        if (action.value > 0 && !state.settings.multiSupplierCart) {
          const others = cart.filter(
            (item) =>
              item.bundleId !== action.bundleId &&
              (bundleById(state.bundles ?? [], item.bundleId ?? "")?.supplier ??
                products
                  .find((candidate) => candidate.id === item.id)
                  ?.offers?.find((offer) => offer.id === item.offerId)?.supplier) !==
                kit!.supplier,
          );
          check(!others.length, "Your cart can only hold items from one supplier.");
        }
        const existing = cart.find((item) => item.bundleId === action.bundleId);
        if (action.value === 0)
          state.cart = cart.filter((item) => item !== existing);
        else if (existing) existing.quantity = action.value;
        else
          cart.push({
            id: action.bundleId,
            bundleId: action.bundleId,
            quantity: action.value,
          });
        break;
      }
      const p = products.find((p) => p.id === action.id);
      const value = action.value;
      /*
       * The offer the caller named, or nothing. It used to fall back to the product's first
       * offer, which turned a stale or foreign offer id into an accepted line for a different
       * listing - the cart then held something the buyer never chose, priced by the product and
       * refused by the server as "the total changed". A refused add is a bug report; an accepted
       * wrong line is a wrong order.
       */
      const offer = p?.offers?.find((candidate) => candidate.id === action.offerId);
      check(
        !action.offerId || !!offer,
        "This item changed. Please reopen it.",
      );
      const options = action.options ?? (p ? defaults(p) : {});
      const size = action.packSize ?? 1;
      // When the caller names an offer the offer is part of the line key, so the same product
      // from two suppliers is two lines. A caller that names none (the quick-add card, the cart
      // row) keeps the product-only key it always used.
      const key = action.offerId
        ? lineKey(action.id, options, action.packSize, action.offerId)
        : lineKey(action.id, options, action.packSize);
      const line = cart.find(
        (item) =>
          item.id === action.id &&
          (action.offerId
            ? lineKey(
                item.id,
                item.options ?? (p ? defaults(p) : {}),
                item.packSize,
                item.offerId,
              )
            : lineKey(
                item.id,
                item.options ?? (p ? defaults(p) : {}),
                item.packSize,
              )) === key,
      );
      const used = cartCount(cart, action.id) - (line?.quantity ?? 0) * size;
      // A listing that counts its own sizes has less to sell in one configuration than in total,
      // so the same configuration already in the cart competes for that smaller shelf.
      const shelf = selectionStock(offer, options);
      const variantUsed = cart
        .filter(
          (item) =>
            item.id === action.id &&
            item !== line &&
            (item.offerId ?? offer?.id) === offer?.id &&
            variantSignature(offer, item.options ?? (p ? defaults(p) : {})) ===
              variantSignature(offer, options),
        )
        .reduce((sum, item) => sum + item.quantity * (item.packSize ?? 1), 0);
      check(
        value === 0 ||
          (p &&
            available(p) &&
            Number.isInteger(value) &&
            value > 0 &&
            validOptions(p, options) &&
            (action.packSize === undefined ||
              p.pack?.size === action.packSize) &&
            // Each offer carries its own stock; the product's is only the fallback.
            used + value * size <= (offer?.stock ?? p.stock) &&
            (!shelf.perVariant || variantUsed + value * size <= shelf.units)),
        "Check the available quantity.",
      );
      // One supplier per cart unless the admin allows mixing; refused, never silently merged.
      if (value > 0 && offer && !state.settings.multiSupplierCart) {
        const others = cart.filter(
          (item) =>
            item.id !== action.id &&
            (products
              .find((candidate) => candidate.id === item.id)
              ?.offers?.find((candidate) => candidate.id === item.offerId)
              ?.supplier ??
              products.find((candidate) => candidate.id === item.id)?.offers?.[0]
                ?.supplier) !== offer.supplier,
        );
        check(
          !others.length,
          "Your cart can only hold items from one supplier.",
        );
      }
      if (value === 0) state.cart = cart.filter((item) => item !== line);
      else if (line)
        Object.assign(line, { quantity: value, options, offerId: offer?.id });
      else
        cart.push({
          id: action.id,
          quantity: value,
          options,
          packSize: action.packSize,
          offerId: offer?.id,
        });
      break;
    }
    case "delivery": {
      if (action.makeDefault) {
        const rows = deliveryBook(state);
        const entry = rows.find((a) => a.id === action.makeDefault);
        check(entry);
        state.delivery = entry;
        state.addresses = rows.filter((a) => a.id !== entry.id);
      } else if (action.delivery === undefined) {
        const rows = deliveryBook(state);
        const id = action.remove ?? state.delivery?.id;
        const remaining = rows.filter((a) => a.id !== id);
        state.delivery = remaining.shift();
        state.addresses = remaining;
      } else {
        const result = deliverySchema.safeParse(action.delivery);
        check(result.success, "Check your delivery details.");
        saveLocation(state, result.data);
      }
      break;
    }
    case "listCreate": {
      const name = action.name.trim();
      check(name.length > 0 && name.length <= 60, "Give the list a name.");
      check(
        !state.lists.some((list) => list.name.toLowerCase() === name.toLowerCase()),
        "A list with this name already exists.",
      );
      const list = purchasingListSchema.safeParse({
        id: action.id,
        name,
        createdAt: new Date().toISOString(),
        items: [],
      });
      check(list.success, "Give the list a name.");
      state.lists = [list.data, ...state.lists];
      break;
    }
    case "listRename": {
      const list = state.lists.find((row) => row.id === action.id);
      const name = action.name.trim();
      check(list, "This list is no longer here.");
      check(name.length > 0 && name.length <= 60, "Give the list a name.");
      check(
        !state.lists.some(
          (row) => row.id !== list!.id && row.name.toLowerCase() === name.toLowerCase(),
        ),
        "A list with this name already exists.",
      );
      list!.name = name;
      break;
    }
    case "listDelete": {
      check(
        state.lists.some((row) => row.id === action.id),
        "This list is no longer here.",
      );
      state.lists = state.lists.filter((row) => row.id !== action.id);
      break;
    }
    case "listAdd": {
      const list = state.lists.find((row) => row.id === action.listId);
      check(list, "This list is no longer here.");
      const product = products.find((candidate) => candidate.id === action.id);
      check(product && product.status === "Published", "This product is not available.");
      const offer = action.offerId
        ? product!.offers?.find((candidate) => candidate.id === action.offerId)
        : product!.offers?.[0];
      const entry = {
        id: action.id,
        offerId: offer?.id,
        options: action.options ?? defaults(product!),
        packSize: action.packSize,
        quantity: Math.max(1, Math.floor(action.quantity ?? 1)),
      };
      const key = listKey(entry);
      const existing = list!.items.find((item) => listKey(item) === key);
      if (existing) existing.quantity = Math.min(9999, existing.quantity + entry.quantity);
      else {
        check(list!.items.length < 200, "This list is full.");
        list!.items.push(entry);
      }
      break;
    }
    case "listQuantity": {
      const list = state.lists.find((row) => row.id === action.listId);
      check(list, "This list is no longer here.");
      const item = list!.items.find((row) => listKey(row) === action.key);
      check(item, "This item changed. Reload the list.");
      if (action.quantity <= 0) list!.items = list!.items.filter((row) => row !== item);
      else item!.quantity = Math.min(9999, Math.floor(action.quantity));
      break;
    }
    case "listRemove": {
      const list = state.lists.find((row) => row.id === action.listId);
      check(list, "This list is no longer here.");
      list!.items = list!.items.filter((row) => listKey(row) !== action.key);
      break;
    }
    case "listToCart": {
      const list = state.lists.find((row) => row.id === action.listId);
      check(list, "This list is no longer here.");
      // A list entry saved without a supplier means "this product", so its first offer is right;
      // a bought line (see `reorder`) never takes that liberty.
      addPurchasedLines(state, listCartLines(state, list!), { firstOffer: true });
      break;
    }
    case "reorder": {
      addPurchasedLines(state, action.lines);
      break;
    }
    case "checkout": {
      const details = deliverySchema.safeParse(action.delivery);
      check(details.success, "Check your delivery details.");
      // The storefront has no account to refuse, so the phone number is the whole of the block.
      check(
        !blockedPhone(state.customers, details.data.phone),
        "This phone number is blocked. Contact the store to place an order.",
      );
      const { country = "Egypt", city, district } = details.data;
      const { fee } = quote(state.zones, country, city, district);
      check(fee !== undefined, "Delivery is unavailable for this location.");
      if (action.remember) saveLocation(state, details.data);
      check(cart.length > 0, "Your cart is empty.");
      const suppliers = state.suppliers?.length ? state.suppliers : defaultSuppliers();
      const items = cart.map(({ id, offerId: lineOffer, bundleId: lineBundle, quantity, options, packSize }) => {
        if (lineBundle) {
          const kit = (state.bundles ?? []).find(
            (candidate) => candidate.id === lineBundle,
          );
          const index = {
            bundles: state.bundles ?? [],
            offers: products.flatMap((product) =>
              (product.offers ?? []).map((offer) => ({
                id: offer.id,
                productId: offer.productId,
                supplier: offer.supplier,
                stock: offer.stock,
                status: offer.status,
              })),
            ),
          };
          check(
            kit && bundleAvailable(kit, index),
            "This bundle is not available.",
          );
          check(
            supplierOpen(suppliers.find((row) => row.id === kit!.supplier)),
            "One of these items is no longer offered. Remove it and try again.",
          );
          check(
            bundleStock(kit!, index) >= quantity,
            "Check the available quantity.",
          );
          // The components are what actually leaves the shelf.
          for (const component of kit!.components) {
            for (const product of products) {
              const offer = product.offers?.find(
                (candidate) => candidate.id === component.offerId,
              );
              if (!offer) continue;
              offer.stock = Math.max(
                0,
                offer.stock - component.quantity * quantity,
              );
              offer.version++;
              // The product's legacy stock mirrors its own supplier's offer, never another's.
              const primary = product.offers?.find(
                (candidate) => candidate.supplier === supplierForOwner[product.owner],
              );
              if (primary) product.stock = primary.stock;
              product.version++;
            }
          }
          return {
            id: kit!.id,
            bundleId: kit!.id,
            components: kit!.components,
            offerId: undefined,
            supplier: kit!.supplier,
            owner: "supplier" as const,
            options: {},
            name: kit!.name,
            ar: kit!.ar,
            image: kit!.image,
            price: kit!.price,
            packSize: undefined,
            quantity,
          };
        }
        const units = quantity * (packSize ?? 1);
        const p = products.find((p) => p.id === id);
        check(
          p &&
            available(p) &&
            (packSize === undefined || p.pack?.size === packSize) &&
            units <= p.stock &&
            validOptions(p, options ?? defaults(p)),
          "Check the available quantity.",
        );
        p.stock -= units;
        p.sales += units;
        p.version++;
        const selection = options ?? defaults(p);
        const offer = p.offers?.find(
          (candidate) => candidate.id === lineOffer,
        ) ?? p.offers?.find((candidate) => candidate.supplier === supplierForOwner[p.owner]);
        // The offer's own numbers win; the legacy fields stay the fallback for older carts.
        const unitPrice = offer?.price ?? p.price;
        const supplier = offer?.supplier ?? supplierForOwner[p.owner];
        // A cart line can outlive the supplier's suspension; the shelf it came from is shut.
        check(
          supplierOpen(suppliers.find((row) => row.id === supplier)),
          "One of these items is no longer offered. Remove it and try again.",
        );
        if (offer) {
          offer.stock = Math.max(0, offer.stock - units);
          offer.version++;
        }
        return {
          id,
          offerId: offer?.id,
          supplier,
          owner: p.owner,
          options: selection,
          name: configuredName(p.name, selection),
          ar: p.ar && configuredName(p.ar, selection),
          image: p.image,
          price: packSize ? (offer?.price ?? p.pack!.price) : unitPrice,
          packSize,
          quantity,
        };
      });
      // One shipment per supplier, each with its own fee: the supplier's fee when it sets one,
      // otherwise the zone fee. The order total is their sum, never the zone fee on top.
      const groups = new Map<string, typeof items>();
      for (const item of items) {
        const supplier = (item as { supplier?: string }).supplier ?? "kelancare-supply";
        groups.set(supplier, [...(groups.get(supplier) ?? []), item]);
      }
      const shipments = [...groups.entries()].map(([supplier, lines]) => {
        const row = suppliers.find((candidate) => candidate.id === supplier);
        // The seller's own fee, or none: the district's fee is the order's own charge below.
        const charge =
          row?.fee === undefined
            ? { fee: 0, source: "none" as const }
            : { fee: row.fee, source: "supplier" as const };
        return {
          supplier: supplier as (typeof suppliers)[number]["id"],
          stage: "Processing" as const,
          deliveryFee: charge.fee,
          feeSource: charge.source,
          items: lines.map((line) => ({
            bundleId: (line as { bundleId?: string }).bundleId,
            components: (line as { components?: { offerId: string; quantity: number }[] })
              .components,
            offerId: (line as { offerId?: string }).offerId ?? offerId(line.id, supplier),
            productId: line.id,
            supplier: supplier as (typeof suppliers)[number]["id"],
            sku:
              products
                .find((candidate) => candidate.id === line.id)
                ?.offers?.find(
                  (candidate) =>
                    candidate.id === (line as { offerId?: string }).offerId,
                )?.sku ?? `${line.id}-${supplier.split("-")[0].toUpperCase()}`,
            name: line.name,
            ar: line.ar,
            image: line.image,
            price: line.price,
            quantity: line.quantity,
            options: line.options,
            packSize: line.packSize,
          })),
          returns: [],
        };
      });
      check(
        state.settings.multiSupplierCart || shipments.length <= 1,
        "Your cart can only hold items from one supplier.",
      );
      const charged = shipments.reduce((sum, shipment) => sum + shipment.deliveryFee, 0);
      // The district's fee is charged once, on top of the sellers' own fees, and it is its own
      // amount on the order so the buyer can add up the screen and get the total.
      check(
        action.expectedFee === undefined || charged + fee === action.expectedFee,
        "Delivery fee changed. Review the total.",
      );
      state.orders.unshift({
        id: nextOrderId(state),
        stage: "Processing",
        cases: [],
        date: action.date,
        delivery: details.data,
        deliveryFee: charged,
        districtFee: fee,
        grandTotal: total(items) + charged + fee,
        placedBy: action.placedBy,
        shipments,
        items,
      });
      state.cart = [];
      break;
    }
    case "advance": {
      const order = state.orders.find((o) => o.id === action.id);
      const stage = nextStage(action.stage);
      check(
        action.role === "admin" &&
          order &&
          order.stage === action.stage &&
          stage,
      );
      // A cancelled order never goes out, so nothing may move it forward.
      check(!order!.cancelledAt, "This order was cancelled.");
      check(validTime(action.date, order.shippedAt ?? order.date));
      order.stage = stage;
      if (stage === "Shipped") order.shippedAt = action.date;
      else order.deliveredAt = action.date;
      // Every shipment moves with the order until a supplier advances its own.
      for (const shipment of order.shipments ?? []) {
        shipment.stage = stage;
        if (stage === "Shipped") shipment.shippedAt = action.date;
        else shipment.deliveredAt = action.date;
      }
      break;
    }
    case "return": {
      // A supplier only ever touches its own shipment.
      addReturn(state, action, (shipment) => {
        check(
          action.role === "admin" || shipment.supplier === activeSupplierId,
          "This shipment belongs to another supplier.",
        );
      });
      break;
    }
    case "returnRequest": {
      const owned = state.orders.find((candidate) => candidate.id === action.orderId);
      check(owned, "Order not found.");
      check(ownsOrder(owned!, action.actor), "This order belongs to another account.");
      addReturn(state, action);
      break;
    }
    case "cancel": {
      const order = state.orders.find((candidate) => candidate.id === action.id);
      check(order, "Order not found.");
      check(ownsOrder(order!, action.actor), "This order belongs to another account.");
      check(!order.cancelledAt, "This order is already cancelled.");
      check(
        order.stage === "Processing",
        "An order can only be cancelled before it ships.",
      );
      const at = Date.parse(action.date);
      const placed = Date.parse(order.date);
      check(
        Number.isFinite(at) &&
          at >= placed &&
          at - placed <= CANCEL_WINDOW_MINUTES * 60 * 1000,
        "The 30-minute cancellation window has closed.",
      );
      // Nothing left the shelf for a cancelled order, so the stock goes back.
      restock(state, order);
      order.cancelledAt = action.date;
      order.cases = [
        ...(order.cases ?? []),
        { kind: "cancel", ref: supportCaseRef(order, "cancel"), at: action.date },
      ];
      break;
    }
    case "rate": {
      const order = state.orders.find(
        (candidate) => candidate.id === action.orderId,
      );
      check(order, "Order not found.");
      const line = deliveredLine(order!, action.offerId);
      // A review belongs to a delivered line: the order has to have delivered this exact line.
      check(line, "Reviews open after delivery.");
      check(
        !reviewedLine(state.reviews ?? [], action.orderId, action.offerId),
        "You already reviewed this item.",
      );
      check(
        Number.isInteger(action.rating) &&
          action.rating >= 1 &&
          action.rating <= 5,
        "Choose a rating from 1 to 5.",
      );
      const note = action.text?.trim();
      check(
        !note || note.length >= 3,
        "Write a few words, or leave the note empty.",
      );
      check(
        Number.isFinite(Date.parse(action.date)) &&
          Date.parse(action.date) >=
            Date.parse(line!.shipment.deliveredAt ?? order!.date),
        "Check the date.",
      );
      state.reviews = [
        ...(state.reviews ?? []),
        {
          orderId: action.orderId,
          offerId: action.offerId,
          productId: line!.item.productId,
          rating: action.rating,
          text: note || undefined,
          at: action.date,
        },
      ];
      break;
    }
    case "complaint": {
      const order = state.orders.find(
        (candidate) => candidate.id === action.orderId,
      );
      check(order, "Order not found.");
      const note = action.note.trim();
      check(note.length >= 3, "Add a reason for the complaint.");
      check(Number.isFinite(Date.parse(action.date)), "Check the date.");
      order.cases = [
        ...(order.cases ?? []),
        {
          kind: "complaint",
          ref: supportCaseRef(order, "complaint"),
          at: action.date,
          note,
        },
      ];
      break;
    }
    case "returnStatus": {
      const order = state.orders.find((candidate) => candidate.id === action.orderId);
      check(order, "Order not found.");
      const shipment = (order.shipments ?? []).find((candidate) =>
        candidate.items.some((item) => item.offerId === action.offerId),
      );
      check(shipment, "This line is not on the order.");
      check(
        action.role === "admin" || shipment.supplier === activeSupplierId,
        "This shipment belongs to another supplier.",
      );
      const entry = shipment.returns.find(
        (candidate) =>
          candidate.sku === action.sku && candidate.at === action.at,
      );
      check(entry, "Return request not found.");
      // Requested → Accepted or Rejected, Accepted → Received.
      check(
        (entry.status === "Requested" && action.status !== "Received") ||
          (entry.status === "Accepted" && action.status === "Received"),
        "That return decision does not follow the last one.",
      );
      entry.status = action.status;
      break;
    }
    case "advanceShipment": {
      const order = state.orders.find((candidate) => candidate.id === action.id);
      check(order, "Order not found.");
      check(!order.cancelledAt, "This order was cancelled.");
      const owner = action.role === "admin" ? action.supplier : activeSupplierId;
      const shipment = (order.shipments ?? []).find(
        (candidate) => candidate.supplier === owner,
      );
      check(shipment, "This order has no shipment for this supplier.");
      const next = nextStage(action.stage);
      check(shipment.stage === action.stage && next, "This shipment already moved.");
      check(validTime(action.date, shipment.shippedAt ?? order.date));
      shipment.stage = next;
      if (next === "Shipped") shipment.shippedAt = action.date;
      else shipment.deliveredAt = action.date;
      // The order is only as advanced as its least advanced shipment.
      order.stage = aggregateStage(order.shipments ?? []);
      break;
    }
    case "receive": {
      const order = state.orders.find((o) => o.id === action.id);
      check(
        order?.stage === "Delivered" &&
          !order.receivedAt &&
          validTime(action.date, order.deliveredAt ?? order.date),
      );
      order.receivedAt = action.date;
      break;
    }
  }
  return state;
}
