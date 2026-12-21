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
  const carried = [order.delivery?.phone, order.placedBy?.phone].filter(
    (value): value is string => !!value,
  );
  // A record that carries no number at all predates the rule: there is nothing to compare it
  // with, so it stays with the person using the app instead of vanishing from their orders. A
  // guest still has no actor, so this never opens a record to someone who is not signed in.
  if (!carried.length) return true;
  const phone = actor.phone ? phoneKey(actor.phone) : "";
  if (!phone) return false;
  return carried.some((value) => phoneKey(value) === phone);
}
