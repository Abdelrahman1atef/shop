import type { Order } from "./shop";
import { phoneKey } from "./customer_record";

/** Who is asking to act on an order. An admin is exempt; a customer is their own number. */
export type OrderActor = { phone?: string; admin?: boolean };

/**
 * Whether an order belongs to the person asking.
 *
 * It belongs to whoever its delivery number identifies, or to whoever placed it in this
 * session. The number is the identity because it is the only thing an order carries that
 * survives from one order to the next; the recipient name on a demo order is a doctor picked
 * per order, not the clinic that placed it. The rule lives here so the command layer and the
 * screens cannot drift apart.
 */
export function ownsOrder(order: Order, actor: OrderActor | undefined): boolean {
  if (!actor) return false;
  if (actor.admin) return true;
  const phone = actor.phone ? phoneKey(actor.phone) : "";
  if (!phone) return false;
  return [order.delivery?.phone, order.placedBy?.phone].some(
    (carried) => !!carried && phoneKey(carried) === phone,
  );
}
