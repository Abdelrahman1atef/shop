// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
import {
  blockedPhone,
  customerByPhone,
  deriveCustomers,
  phoneKey,
} from "@shop/shared/domain/customers";
import { orderValue } from "@shop/shared/domain/customers";
import type { Shop } from "@shop/shared/domain/shop";

/**
 * CUSTOMERS: a customer is the orders placed against one phone number.
 *
 * There is no account system in this tree, so the derivation is the whole feature: the same
 * number written two ways has to be one person, the facts have to come from the orders rather
 * than a second copy, and the block has to be refused by the command that writes an order.
 */

const baseline = (): Shop => migrate(seed()).shop;

function withOrders(
  deliveries: { phone: string; recipient: string; date: string; address?: string; cancelled?: boolean }[],
): Shop {
  let shop = baseline();
  shop = { ...shop, orders: [] };
  for (const row of deliveries) {
    shop = {
      ...shop,
      orders: [
        {
          id: String(2000 + shop.orders.length),
          date: row.date,
          stage: "Delivered",
          cases: [],
          cancelledAt: row.cancelled ? `${row.date}T12:00:00.000Z` : undefined,
          deliveryFee: 2500,
          delivery: {
            recipient: row.recipient,
            phone: row.phone,
            city: "Cairo",
            district: "Maadi",
            address: row.address ?? "12 El Nasr Street",
            notes: "",
          },
          items: [
            {
              id: "D101",
              name: "Filtek Universal Composite A2",
              image: 0,
              price: 125000,
              quantity: 1,
              owner: "admin",
            },
          ],
        },
        ...shop.orders,
      ],
    };
  }
  return shop;
}

const placeOrder = (shop: Shop, phone: string) =>
  apply(shop, {
    type: "checkout",
    date: "2026-12-20T10:00:00.000Z",
    remember: false,
    delivery: {
      recipient: "New buyer",
      phone,
      city: "Cairo",
      district: "Maadi",
      address: "5 Road 9",
      notes: "",
    },
  } as never);

describe("CUSTOMER one phone number is one customer", () => {
  it("CUSTOMER reads the same number written in every way as one key", () => {
    const key = "+201000000000";
    expect(phoneKey("01000000000")).toBe(key);
    expect(phoneKey("0100 000 0000")).toBe(key);
    expect(phoneKey("+20 100 000 0000")).toBe(key);
    expect(phoneKey("00201000000000")).toBe(key);
    expect(phoneKey("٠١٠٠٠٠٠٠٠٠٠")).toBe(key);
    expect(phoneKey("1000000000")).toBe(key);
    // A number that is not Egyptian keeps its own prefix rather than being bent into one.
    expect(phoneKey("+971501234567")).toBe("+971501234567");
    expect(phoneKey("")).toBe("");
  });

  it("CUSTOMER groups the orders of one number into one customer, newest first", () => {
    const shop = withOrders([
      { phone: "01000000000", recipient: "Dr. Nour", date: "2026-11-01" },
      { phone: "+201000000000", recipient: "Dr. Nour", date: "2026-12-01" },
      { phone: "٠١٠٠٠٠٠٠٠٠٠", recipient: "Dr. Nour", date: "2026-10-01" },
      { phone: "01234567890", recipient: "Dr. Karim", date: "2026-12-02" },
    ]);
    const customers = deriveCustomers(shop);
    expect(customers.map((customer) => customer.phone)).toEqual([
      "+201234567890",
      "+201000000000",
    ]);
    const nour = customers[1]!;
    expect(nour.orderCount).toBe(3);
    expect(nour.orders.map((order) => order.date)).toEqual([
      "2026-12-01",
      "2026-11-01",
      "2026-10-01",
    ]);
    expect(nour.firstOrder).toBe("2026-10-01");
    expect(nour.lastOrder).toBe("2026-12-01");
    expect(nour.name).toBe("Dr. Nour");
    expect(nour.spent).toBe(3 * orderValue(nour.orders[0]!));
  });

  it("CUSTOMER counts a cancelled order but leaves it out of the spend", () => {
    const shop = withOrders([
      { phone: "01000000000", recipient: "A", date: "2026-12-01" },
      { phone: "01000000000", recipient: "A", date: "2026-12-02", cancelled: true },
    ]);
    const customer = deriveCustomers(shop)[0]!;
    expect(customer.orderCount).toBe(2);
    expect(customer.cancelled).toBe(1);
    expect(customer.spent).toBe(orderValue(customer.orders[1]!));
  });

  it("CUSTOMER lists the addresses they have ordered to, once each, newest first", () => {
    const shop = withOrders([
      { phone: "01000000000", recipient: "A", date: "2026-10-01", address: "1 Old Street" },
      { phone: "01000000000", recipient: "A", date: "2026-11-01", address: "1 Old Street" },
      { phone: "01000000000", recipient: "A", date: "2026-12-01", address: "2 New Street" },
    ]);
    const customer = deriveCustomers(shop)[0]!;
    expect(customer.addresses.map((address) => address.address)).toEqual([
      "2 New Street",
      "1 Old Street",
    ]);
  });

  it("CUSTOMER ignores an order with no delivery details and a record with no orders", () => {
    const shop = withOrders([]);
    shop.customers = [
      { phone: "+201111111111", status: "blocked", note: "orphan" },
    ];
    expect(deriveCustomers(shop)).toEqual([]);
    expect(customerByPhone(shop, "01111111111")).toBeUndefined();
  });
});

describe("CUSTOMER the block is enforced by the command that writes an order", () => {
  const blocked = (): Shop => {
    const shop = withOrders([
      { phone: "01000000000", recipient: "Dr. Nour", date: "2026-12-01" },
    ]);
    return apply(shop, {
      type: "customer",
      role: "admin",
      phone: "01000000000",
      status: "blocked",
      at: "2026-12-19T10:00:00.000Z",
    });
  };

  it("CUSTOMER keeps the admin's status and note on the record, and nothing else", () => {
    const shop = blocked();
    expect(shop.customers).toEqual([
      {
        phone: "+201000000000",
        status: "blocked",
        note: "",
        updatedAt: "2026-12-19T10:00:00.000Z",
      },
    ]);
    const withNote = apply(shop, {
      type: "customer",
      role: "admin",
      phone: "+201000000000",
      note: "Calls before dispatch",
      at: "2026-12-19T11:00:00.000Z",
    });
    const customer = deriveCustomers(withNote)[0]!;
    expect(customer.status).toBe("blocked");
    expect(customer.note).toBe("Calls before dispatch");
    // The order facts are still read from the order, not copied onto the record.
    expect(customer.orderCount).toBe(1);
    expect(withNote.customers![0]).not.toHaveProperty("orderCount");
  });

  it("CUSTOMER refuses a checkout from a blocked number, in the reader's words", () => {
    const shop = blocked();
    expect(blockedPhone(shop.customers, "0100 000 0000")).toBe(true);
    expect(() => placeOrder(shop, "01000000000")).toThrow(ShopError);
    expect(() => placeOrder(shop, "01000000000")).toThrow(
      "This phone number is blocked. Contact the store to place an order.",
    );
    // Another number is still free to order.
    expect(placeOrder(shop, "01555555555").orders.length).toBe(2);
  });

  it("CUSTOMER unblocks by writing the status back, and the block lifts", () => {
    const shop = apply(blocked(), {
      type: "customer",
      role: "admin",
      phone: "01000000000",
      status: "active",
      at: "2026-12-19T12:00:00.000Z",
    });
    expect(blockedPhone(shop.customers, "01000000000")).toBe(false);
    expect(placeOrder(shop, "01000000000").orders.length).toBe(2);
  });

  it("CUSTOMER refuses a record for a phone that never ordered, and a supplier's attempt", () => {
    const shop = withOrders([
      { phone: "01000000000", recipient: "A", date: "2026-12-01" },
    ]);
    expect(() =>
      apply(shop, {
        type: "customer",
        role: "admin",
        phone: "01999999999",
        status: "blocked",
        at: "2026-12-19T10:00:00.000Z",
      }),
    ).toThrow("This customer has no orders here.");
    expect(() =>
      apply(shop, {
        type: "customer",
        role: "supplier",
        phone: "01000000000",
        status: "blocked",
        at: "2026-12-19T10:00:00.000Z",
      } as never),
    ).toThrow("Only an admin can change a customer.");
  });
});
