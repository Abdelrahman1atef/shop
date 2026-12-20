import type { Order, SupportCase } from "./shop";
import type { Shipment } from "./shipments";
import type { Supplier } from "./suppliers";

/**
 * The rules a customer acts under once an order exists: the 30-minute self-cancel window, the
 * return window that opens at delivery, and the processing time a supplier publishes.
 *
 * They live here rather than in a screen because the command that enforces a rule and the screen
 * that explains it have to agree. A screen that counted the window itself would drift from the
 * command that refuses it, and the customer would be told "you can cancel" by a button that
 * throws.
 */

/** The window in which a customer can cancel their own order, from the moment it was placed. */
export const CANCEL_WINDOW_MINUTES = 30;

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/** When the self-cancel window closes, as a timestamp. */
export function cancelWindowEnds(order: Order): number {
  return Date.parse(order.date) + CANCEL_WINDOW_MINUTES * MINUTE;
}

/**
 * Why the customer cannot cancel this order, or `undefined` when they still can.
 *
 * The three reasons are separate because they mean different things to a person: the order is
 * already cancelled, it has moved past processing, or their own 30 minutes ran out.
 */
export function cancelRefusal(
  order: Order,
  now: string,
): "cancelled" | "moved" | "closed" | undefined {
  if (order.cancelledAt) return "cancelled";
  if (order.stage !== "Processing") return "moved";
  const at = Date.parse(now);
  if (!Number.isFinite(at)) return "closed";
  return at > cancelWindowEnds(order) ? "closed" : undefined;
}

/** The last moment a return can be requested on a delivered shipment, as a timestamp. */
export function returnWindowEnds(
  shipment: Shipment,
  supplier: Supplier | undefined,
): number | undefined {
  if (!shipment.deliveredAt) return undefined;
  const days = supplier?.returnWindowDays ?? 14;
  return Date.parse(shipment.deliveredAt) + days * DAY;
}

/** Whether a return can still be requested on this shipment, at `now`. */
export function returnWindowOpen(
  shipment: Shipment,
  supplier: Supplier | undefined,
  now: string,
): boolean {
  const ends = returnWindowEnds(shipment, supplier);
  if (ends === undefined || shipment.stage !== "Delivered") return false;
  return Date.parse(now) <= ends;
}

/**
 * The day a supplier's published processing time says an order placed at `from` leaves them.
 * It is the preparation time the supplier declares, not a transit estimate: nothing in the model
 * carries delivery days, and inventing them would be a promise the store cannot keep.
 */
export function shipsOn(from: string, supplier: Supplier | undefined): string | undefined {
  const start = Date.parse(from);
  if (!Number.isFinite(start)) return undefined;
  const days = supplier?.prepDays ?? 1;
  return new Date(start + days * DAY).toISOString();
}

/** The reference a case is given, unique within its order and stable for its kind and position. */
export function supportCaseRef(order: Order, kind: SupportCase["kind"]): string {
  const cases = order.cases ?? [];
  const same = cases.filter((entry) => entry.kind === kind).length;
  const prefix = kind === "return" ? "R" : kind === "complaint" ? "P" : "C";
  return `SR-${order.id}-${prefix}${same + 1}`;
}

/** An order that was cancelled reads as cancelled, whatever stage its shipments stopped at. */
export function orderStatus(order: Order): Order["stage"] | "Cancelled" {
  return order.cancelledAt ? "Cancelled" : order.stage;
}

/** The return a case refers to, found by the SKU and the moment the case was opened. */
export function caseReturn(order: Order, entry: SupportCase) {
  if (entry.kind !== "return" || !entry.sku) return undefined;
  for (const shipment of order.shipments ?? []) {
    const found = shipment.returns.find(
      (row) => row.sku === entry.sku && row.at === entry.at,
    );
    if (found) return found;
  }
  return undefined;
}
