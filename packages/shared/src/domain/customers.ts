import type { Order, Shop } from "./shop";
import { phoneKey, type CustomerStatus } from "./customer_record";

export {
  blockedPhone,
  customerRecordSchema,
  customerStatuses,
  phoneDigits,
  phoneKey,
  type CustomerRecord,
  type CustomerStatus,
} from "./customer_record";

/**
 * A customer, read back from the orders placed against one phone number.
 *
 * The storefront has no account system: an order carries the buyer's name, phone, city and
 * address inline, and nothing is signed in. A customer is therefore not a row somebody creates,
 * it is the set of orders that share a phone number. Only the two things the shop decides for
 * itself — the status and the internal note — are stored (`customerRecordSchema`); the counts,
 * the spend and the addresses are derived on every read, so a new order updates the customer
 * without a second write and the two can never disagree.
 */

export type CustomerAddress = {
  label?: string;
  address: string;
  city: string;
  district: string;
  /** The date of the newest order that used this address. */
  at: string;
};

export type Customer = {
  /** The canonical phone number, and the record's key. */
  phone: string;
  /** The number as it was last typed, for the screen to print. */
  displayPhone: string;
  /** The recipient on the newest order. */
  name: string;
  city: string;
  district: string;
  /** Every distinct address they have ordered to, newest first. */
  addresses: CustomerAddress[];
  /** Their orders, newest first. */
  orders: Order[];
  orderCount: number;
  /** Orders they cancelled themselves. They stay in the count and out of the spend. */
  cancelled: number;
  /** Piastres, items plus delivery, cancelled orders excluded. */
  spent: number;
  firstOrder: string;
  lastOrder: string;
  status: CustomerStatus;
  note: string;
  updatedAt?: string;
};

/** What one order was worth: its lines plus the delivery charged on it, district fee included. */
export function orderValue(order: Order): number {
  return (
    order.items.reduce((sum, item) => sum + item.price * item.quantity, 0) +
    (order.deliveryFee ?? 0) +
    // The district's fee is money the buyer paid, so it belongs to what the order was worth.
    (order.districtFee ?? 0)
  );
}

const newestFirst = (a: Order, b: Order) =>
  a.date === b.date ? (a.id < b.id ? 1 : a.id > b.id ? -1 : 0) : a.date < b.date ? 1 : -1;

/**
 * Every customer the orders describe, newest order first.
 *
 * An order with no delivery details cannot be attributed to anybody and is left out; every
 * order the storefront writes carries them. A record with no orders behind it is not shown
 * either, because the orders are what make the customer.
 */
export function deriveCustomers(shop: Shop): Customer[] {
  const records = new Map(
    (shop.customers ?? []).map((record) => [record.phone, record]),
  );
  const byPhone = new Map<string, Order[]>();
  for (const order of shop.orders) {
    const key = phoneKey(order.delivery?.phone ?? "");
    if (!key) continue;
    byPhone.set(key, [...(byPhone.get(key) ?? []), order]);
  }
  const customers: Customer[] = [];
  for (const [phone, list] of byPhone) {
    const orders = [...list].sort(newestFirst);
    const latest = orders[0]!;
    const seen = new Set<string>();
    const addresses: CustomerAddress[] = [];
    for (const order of orders) {
      const delivery = order.delivery;
      if (!delivery) continue;
      const signature = [delivery.address, delivery.city, delivery.district].join("|");
      if (seen.has(signature)) continue;
      seen.add(signature);
      addresses.push({
        label: delivery.label,
        address: delivery.address,
        city: delivery.city,
        district: delivery.district,
        at: order.date,
      });
    }
    const record = records.get(phone);
    customers.push({
      phone,
      displayPhone: latest.delivery?.phone ?? phone,
      name: latest.delivery?.recipient ?? "",
      city: latest.delivery?.city ?? "",
      district: latest.delivery?.district ?? "",
      addresses,
      orders,
      orderCount: orders.length,
      cancelled: orders.filter((order) => order.cancelledAt).length,
      spent: orders
        .filter((order) => !order.cancelledAt)
        .reduce((sum, order) => sum + orderValue(order), 0),
      firstOrder: orders[orders.length - 1]!.date,
      lastOrder: latest.date,
      status: record?.status ?? "active",
      note: record?.note ?? "",
      updatedAt: record?.updatedAt,
    });
  }
  return customers.sort((a, b) =>
    a.lastOrder === b.lastOrder
      ? a.phone.localeCompare(b.phone)
      : a.lastOrder < b.lastOrder
        ? 1
        : -1,
  );
}

/** The customer a typed phone number belongs to, if they have ordered. */
export function customerByPhone(
  shop: Shop,
  phone: string,
): Customer | undefined {
  const key = phoneKey(phone);
  if (!key) return undefined;
  return deriveCustomers(shop).find((customer) => customer.phone === key);
}
