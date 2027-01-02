import type { Prisma, Supplier } from "@prisma/client";
import type { Address } from "@shop/contract/identity";
import type { SellerSummary } from "@shop/contract/catalogue";
import { orderStages, type Order, type OrderCase, type OrderLine, type Shipment } from "@shop/contract/orders";

/**
 * A stored order, as the contract describes it.
 *
 * The projection is the only place a database row becomes an order on the wire. The create and
 * the read both come through here, so the order a buyer gets back the moment they place it is
 * the same order they get when they open it again: one shape, one set of totals, one stage.
 */

export const orderInclude = {
  placedBy: true,
  customer: true,
  shipments: {
    orderBy: { createdAt: "asc" },
    include: { supplier: true, lines: { orderBy: { createdAt: "asc" } } },
  },
  cases: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
type ShipmentRow = OrderWithRelations["shipments"][number];
type LineRow = ShipmentRow["lines"][number];

/** What a line kept of its product at the moment it was bought. */
type Snapshot = {
  name?: string;
  ar?: string;
  brand?: string;
  image?: string | null;
  /** The pack the line was sold in, because `OrderLine` has no column of its own for it. */
  packSize?: number;
};

/** The order is only as advanced as its least advanced shipment. */
function stageOf(row: OrderWithRelations): Order["stage"] {
  const stages = row.shipments.map((shipment) => shipment.stage as Order["stage"]);
  if (!stages.length) return row.stage as Order["stage"];
  return stages.sort((a, b) => orderStages.indexOf(a) - orderStages.indexOf(b))[0];
}

/**
 * The database's three methods, in the contract's two words.
 *
 * The owner settled the three on 21 December (cash on delivery, Vodafone Cash, InstaPay), so the
 * database carries the decision and `packages/contract/src/orders.ts` is the side that has to
 * change. Until it does, both wallets read as `TRANSFER`, which is what they are. Nothing in
 * this slice writes either of them.
 */
function paymentMethodOf(value: string): Order["paymentMethod"] {
  return value === "COD" ? "COD" : "TRANSFER";
}

function sellerOf(row: Supplier): SellerSummary {
  return {
    id: row.id,
    name: row.name,
    ar: row.nameAr,
    initials: row.initials,
    fee: row.fee === null ? null : Number(row.fee),
    prepDays: row.prepDays,
    rating: row.rating,
    area: row.area,
    returnWindowDays: row.returnWindowDays,
    returnPolicy: row.returnPolicy,
    returnPolicyAr: row.returnPolicyAr,
    status: row.status,
  };
}

function lineOf(row: LineRow): OrderLine {
  const snapshot = (row.productSnapshot ?? {}) as Snapshot;
  return {
    id: row.id,
    offerId: row.offerId,
    productId: row.productId,
    // The snapshot is written by this API, so the fallbacks are for a row written by hand and
    // are never expected to be used; the product id is the only thing that is certainly there.
    name: snapshot.name || row.productId,
    ar: snapshot.ar || snapshot.name || row.productId,
    brand: snapshot.brand ?? "",
    image: snapshot.image ?? null,
    packLabel: row.packLabel,
    options: (row.options ?? {}) as Record<string, string>,
    unitPrice: Number(row.unitPrice),
    quantity: row.quantity,
    lineTotal: Number(row.lineTotal),
    taxBps: row.taxBps,
    taxAmount: row.taxAmount === null ? null : Number(row.taxAmount),
    // A review is a separate row that points at this line, and none is written by placing an
    // order: the buyer has nothing to review until it is delivered.
    reviewed: false,
  };
}

function shipmentOf(row: ShipmentRow): Shipment {
  return {
    id: row.id,
    supplier: sellerOf(row.supplier),
    stage: row.stage as Shipment["stage"],
    deliveryFee: Number(row.deliveryFee),
    subtotal: Number(row.subtotal),
    lines: row.lines.map(lineOf),
    shippedAt: row.shippedAt ? row.shippedAt.toISOString() : null,
    deliveredAt: row.deliveredAt ? row.deliveredAt.toISOString() : null,
    receivedAt: row.receivedAt ? row.receivedAt.toISOString() : null,
    version: row.version,
  };
}

function caseOf(row: OrderWithRelations["cases"][number]): OrderCase {
  return {
    id: row.id,
    kind: row.kind as OrderCase["kind"],
    ref: row.ref,
    status: row.status as OrderCase["status"],
    offerId: row.offerId,
    quantity: row.quantity,
    note: row.note,
    at: row.createdAt.toISOString(),
  };
}

export function projectOrder(row: OrderWithRelations): Order {
  const placedBy = row.placedBy ?? row.customer;
  return {
    id: row.id,
    number: row.number,
    stage: stageOf(row),
    placedBy: {
      id: placedBy.id,
      name: placedBy.name,
      phone: placedBy.phone,
    },
    address: row.addressSnapshot as unknown as Address,
    shipments: row.shipments.map(shipmentOf),
    cases: row.cases.map(caseOf),
    paymentMethod: paymentMethodOf(row.paymentMethod),
    paymentState: row.paymentState as Order["paymentState"],
    subtotal: Number(row.subtotal),
    discountTotal: Number(row.discountTotal),
    taxTotal: Number(row.taxTotal),
    deliveryFee: Number(row.deliveryFee),
    districtFee: Number(row.districtFee),
    grandTotal: Number(row.grandTotal),
    currency: row.currency as Order["currency"],
    selfCancelUntil: row.selfCancelUntil ? row.selfCancelUntil.toISOString() : null,
    cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    version: row.version,
  };
}
