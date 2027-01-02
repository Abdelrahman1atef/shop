import { randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import type { Address } from "@shop/contract/identity";
import type { Order, OrderRequest } from "@shop/contract/orders";
import { errors, ok } from "../http/envelope.js";
import type { IdempotentSettlement } from "../http/guards.js";
import { orderInclude, projectOrder } from "./project.js";

/**
 * The order write path.
 *
 * Three rules hold the whole thing up, and each one is a place where a cheaper implementation
 * would be wrong:
 *
 * 1. **The server prices the order, never the browser.** A line names an offer and a quantity.
 *    The price, the pack and the stock all come from the `Offer` row, read in this transaction.
 *    Nothing the client sends can move a number.
 * 2. **Stock moves under a lock.** The offers are read `FOR UPDATE` before anything is checked,
 *    so two buyers racing for the last unit are serialised and the loser is told, rather than
 *    both being told yes and the shelf going to minus one.
 * 3. **The total is the one the buyer agreed to.** The server adds up what it priced and refuses
 *    the order when that differs from `expectedGrandTotal`, which is the total the screen showed.
 *
 * Everything happens in one transaction: the stock movement, the sales count, the order, its
 * shipments, its lines, the read-back that answers the caller, and the idempotency row when the
 * route sent one. A failure anywhere leaves the database exactly as it was, and a success leaves
 * the order and the answer about it committed together, so a retry after a lost response replays
 * the order instead of placing a second one.
 */

const DEFAULT_CANCEL_WINDOW_MINUTES = 30;
/** How long a transaction may take before Prisma rolls it back. The lock wait is the reason. */
const TRANSACTION_TIMEOUT_MS = 15_000;

type LockedOffer = {
  id: string;
  productId: string;
  supplierId: string;
  price: bigint;
  stock: number;
  packSize: number;
  status: string;
  supplierStatus: string;
  supplierFee: bigint | null;
  productStatus: string;
  nameEn: string;
  nameAr: string;
  brand: string;
};

type PricedLine = {
  offer: LockedOffer;
  quantity: number;
  options: Record<string, string>;
  unitPrice: bigint;
  lineTotal: bigint;
};

/** One seller's share of the order: the lines it ships and the fee it charges for them. */
type ShipmentDraft = {
  supplierId: string;
  deliveryFee: bigint;
  subtotal: bigint;
  lines: PricedLine[];
};

const sum = (values: bigint[]): bigint => values.reduce((total, value) => total + value, 0n);

/**
 * The delivery fee the address names: country, then city, then area, and the fee is on the area.
 *
 * A name that resolves to nothing is refused, the same way the storefront refuses a location it
 * has no fee for, rather than charging zero and shipping for free.
 */
async function areaFee(tx: Prisma.TransactionClient, address: Address): Promise<bigint> {
  const unavailable = errors.validation("Delivery is unavailable for this location.");
  const country = await tx.country.findFirst({
    where: { active: true, OR: [{ nameEn: address.country }, { nameAr: address.country }] },
  });
  if (!country) throw unavailable;
  const city = await tx.city.findFirst({
    where: { countryId: country.id, active: true, OR: [{ nameEn: address.city }, { nameAr: address.city }] },
  });
  if (!city) throw unavailable;
  const area = await tx.area.findFirst({
    where: { cityId: city.id, active: true, OR: [{ nameEn: address.district }, { nameAr: address.district }] },
  });
  if (!area) throw unavailable;
  return area.fee;
}

/**
 * The offers the order is about, locked for the rest of the transaction.
 *
 * `FOR UPDATE` is the whole point: it takes a row lock that the second buyer's transaction has
 * to wait for, so the stock each of them reads is the stock after the other one has written.
 * Without it both read five units, both sell five, and the shelf holds minus five.
 *
 * The rows come back in id order so two carts that share two offers take their locks in the
 * same order and cannot deadlock each other.
 */
async function lockOffers(
  tx: Prisma.TransactionClient,
  offerIds: string[],
): Promise<Map<string, LockedOffer>> {
  const rows = await tx.$queryRaw<LockedOffer[]>(Prisma.sql`
    SELECT o.id, o.productId, o.supplierId, o.price, o.stock, o.packSize, o.status,
           s.status AS supplierStatus, s.fee AS supplierFee,
           p.status AS productStatus, p.nameEn, p.nameAr, p.brand
      FROM Offer o
      JOIN Supplier s ON s.id = o.supplierId
      JOIN Product p ON p.id = o.productId
     WHERE o.id IN (${Prisma.join(offerIds)})
     ORDER BY o.id
       FOR UPDATE
  `);
  return new Map(rows.map((row) => [row.id, row]));
}

/** A human reference for the order. The day plus six random hex digits, unique by index. */
function orderNumber(now: Date): string {
  const day = now.toISOString().slice(0, 10).replace(/-/g, "");
  return `KC-${day}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

/**
 * Saves the address the buyer asked to keep.
 *
 * An address the request names by id is updated in place, so a buyer who picks one of their own
 * does not collect a copy of it per order. The first address a customer saves becomes their
 * default; a later one does not silently take that over.
 */
async function rememberAddress(
  tx: Prisma.TransactionClient,
  profileId: string,
  address: Address,
): Promise<void> {
  const data = {
    recipient: address.recipient,
    phone: address.phone,
    country: address.country,
    city: address.city,
    district: address.district,
    addressLine: address.address,
    notes: address.notes,
    lat: address.lat ?? null,
    lng: address.lng ?? null,
  };
  const existing = address.id
    ? await tx.address.findFirst({ where: { id: address.id, customerId: profileId } })
    : null;
  if (existing) {
    await tx.address.update({ where: { id: existing.id }, data });
    return;
  }
  const saved = await tx.address.count({ where: { customerId: profileId } });
  await tx.address.create({
    data: { ...data, customerId: profileId, label: address.label ?? null, isDefault: saved === 0 },
  });
}

export async function placeOrder(
  prisma: PrismaClient,
  input: {
    profileId: string;
    request: OrderRequest;
    /** Writes the answer onto the idempotency row inside the transaction that wrote the order. */
    settlement?: IdempotentSettlement;
  },
): Promise<Order> {
  const { profileId, request } = input;

  // A bundle line names a kit, and a kit's stock is its components' stock, which the browser
  // command walks itself. That is a write path of its own, so a bundle line is refused here
  // rather than half-written.
  if (request.lines.some((line) => line.bundleId)) {
    throw errors.validation(
      "Bundles cannot be ordered through this API yet. Add their items one by one.",
    );
  }

  const offerIds = [...new Set(request.lines.map((line) => line.offerId as string))];

  return prisma.$transaction(
    async (tx) => {
      const zoneFee = await areaFee(tx, request.address);
      const locked = await lockOffers(tx, offerIds);

      // The price, the pack and the availability of every line, from the locked rows.
      const priced: PricedLine[] = [];
      const unitsPerOffer = new Map<string, number>();
      for (const line of request.lines) {
        const offer = locked.get(line.offerId as string);
        if (
          !offer ||
          offer.status !== "PUBLISHED" ||
          offer.productStatus !== "PUBLISHED" ||
          offer.supplierStatus !== "ACTIVE"
        ) {
          throw errors.validation(
            "One of these items is no longer offered. Remove it and try again.",
          );
        }
        // `packSize` 0 is the single unit and anything above is a pack, which is a separate
        // offer row. A line that asks for a different pack than the offer is a different item.
        if ((line.packSize ?? 0) !== offer.packSize) {
          throw errors.validation(
            "One of these items changed pack size. Reload the cart and try again.",
          );
        }
        priced.push({
          offer,
          quantity: line.quantity,
          options: line.options ?? {},
          unitPrice: offer.price,
          lineTotal: offer.price * BigInt(line.quantity),
        });
        unitsPerOffer.set(offer.id, (unitsPerOffer.get(offer.id) ?? 0) + line.quantity);
      }

      // Checked per offer, not per line: two lines of the same offer add up to what leaves the
      // shelf, and checking each line on its own would let a cart take more than there is.
      for (const [offerId, units] of unitsPerOffer) {
        const offer = locked.get(offerId);
        if (!offer || units > offer.stock) {
          throw errors.validation(
            "Check the available quantity: there are not enough units of one of these items.",
          );
        }
      }

      // One shipment per seller, carrying the seller's own fee or nothing. The area's fee is the
      // order's own charge below: charged once for the address the buyer chose, kept out of the
      // shipments so the order can show and audit it on its own line.
      const drafts = new Map<string, ShipmentDraft>();
      for (const line of priced) {
        const draft = drafts.get(line.offer.supplierId) ?? {
          supplierId: line.offer.supplierId,
          deliveryFee: line.offer.supplierFee ?? 0n,
          subtotal: 0n,
          lines: [],
        };
        draft.subtotal += line.lineTotal;
        draft.lines.push(line);
        drafts.set(line.offer.supplierId, draft);
      }

      const subtotal = sum(priced.map((line) => line.lineTotal));
      const deliveryFee = sum([...drafts.values()].map((draft) => draft.deliveryFee));
      // The district's fee, charged once for the address, and its own amount on the order.
      const districtFee = zoneFee;
      // Nothing in this store is discounted or taxed yet, and a zero is written rather than
      // left null so the order states what it charged and what it did not.
      const grandTotal = subtotal + deliveryFee + districtFee;

      if (grandTotal !== BigInt(request.expectedGrandTotal)) {
        throw errors.conflict("The total changed. Review the order before placing it.");
      }

      const now = new Date();
      const window = await tx.setting.findUnique({ where: { key: "cancelWindowMinutes" } });
      const minutes =
        typeof window?.value === "number" && Number.isFinite(window.value) && window.value >= 0
          ? window.value
          : DEFAULT_CANCEL_WINDOW_MINUTES;

      // Stock moves before the order exists, inside the same transaction: the shelf and the
      // order are never out of step, and a refusal below rolls both back.
      for (const [offerId, units] of unitsPerOffer) {
        await tx.offer.update({
          where: { id: offerId },
          data: { stock: { decrement: units }, version: { increment: 1 } },
        });
      }
      const unitsPerProduct = new Map<string, number>();
      for (const line of priced) {
        const productId = line.offer.productId;
        unitsPerProduct.set(productId, (unitsPerProduct.get(productId) ?? 0) + line.quantity);
      }
      for (const [productId, units] of unitsPerProduct) {
        await tx.product.update({ where: { id: productId }, data: { sales: { increment: units } } });
      }

      const created = await tx.order.create({
        data: {
          number: orderNumber(now),
          customerId: profileId,
          // The buyer places their own order. A staff member placing it for a clinic is a
          // different flow, and this field is where that distinction will live.
          placedById: profileId,
          stage: "PROCESSING",
          // Cash on delivery is the only method this slice writes. The other two are the
          // owner's decision and land with the payment slice.
          paymentMethod: "COD",
          paymentState: "NONE",
          subtotal,
          discountTotal: 0n,
          taxTotal: 0n,
          deliveryFee,
          districtFee,
          grandTotal,
          currency: "EGP",
          addressSnapshot: request.address as unknown as Prisma.InputJsonValue,
          note: request.note ?? null,
          selfCancelUntil: new Date(now.getTime() + minutes * 60_000),
          shipments: {
            create: [...drafts.values()].map((draft) => ({
              supplier: { connect: { id: draft.supplierId } },
              stage: "PROCESSING" as const,
              deliveryFee: draft.deliveryFee,
              subtotal: draft.subtotal,
            })),
          },
        },
        include: { shipments: { select: { id: true, supplierId: true } } },
      });

      // The lines are written after the order, because a line carries both its order and its
      // shipment and neither id exists until the rows above do. One statement for all of them.
      const shipmentIdOf = new Map(
        created.shipments.map((shipment) => [shipment.supplierId, shipment.id]),
      );
      await tx.orderLine.createMany({
        data: [...drafts.values()].flatMap((draft) =>
          draft.lines.map((line) => ({
            orderId: created.id,
            shipmentId: shipmentIdOf.get(draft.supplierId) as string,
            offerId: line.offer.id,
            productId: line.offer.productId,
            // What the buyer saw, kept on the line: a later rename or re-price of the product
            // must not rewrite an order that was already placed.
            productSnapshot: {
              name: line.offer.nameEn,
              ar: line.offer.nameAr,
              brand: line.offer.brand,
              image: null,
              packSize: line.offer.packSize,
            } as Prisma.InputJsonValue,
            options: line.options as Prisma.InputJsonValue,
            // The schema has no packSize column on a line, so the pack travels in the snapshot
            // and this label stays empty until the two agree.
            packLabel: null,
            unitPrice: line.unitPrice,
            quantity: line.quantity,
            lineTotal: line.lineTotal,
          })),
        ),
      });

      if (request.rememberAddress) await rememberAddress(tx, profileId, request.address);

      // The read-back the caller is answered with, inside the transaction: what the response says
      // and what the database holds cannot disagree, and the idempotency row is settled here too.
      const row = await tx.order.findUniqueOrThrow({
        where: { id: created.id },
        include: orderInclude,
      });
      const order = projectOrder(row);
      await input.settlement?.settle(tx, { status: 201, body: ok(order, "Order placed.") });
      return order;
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );
}
