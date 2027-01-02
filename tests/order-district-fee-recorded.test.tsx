// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { OrderItems } from "@shop/shared/features/orders/presentation/widgets/OrderItems";
import { store } from "@shop/shared/data/shop_storage";
import type { Order } from "@shop/shared/domain/shop";
import { orderValue } from "@shop/shared/domain/customers";

/**
 * A placed order reads what it was charged, never what the shop charges today.
 *
 * The district's fee is new, so an order placed before it carries none. That order's total must
 * stay exactly what the buyer agreed to, even after the district's fee changes in the shop's
 * configuration - otherwise this change rewrites history every time someone edits a zone.
 */

const order = (over: Partial<Order>): Order =>
  ({
    id: "K-1",
    date: "2027-01-02T09:00:00.000Z",
    stage: "Processing",
    cases: [],
    delivery: {
      recipient: "Buyer",
      phone: "+201010000000",
      country: "Egypt",
      city: "Cairo",
      district: "المعادي",
      address: "Street 1",
    },
    items: [
      {
        id: "p-1",
        offerId: "o-1",
        quantity: 1,
        name: "Line",
        image: 0,
        price: 479500,
        owner: "admin",
      },
    ],
    deliveryFee: 9500,
    ...over,
  }) as unknown as Order;

afterEach(cleanup);

it("an order placed before the district fee keeps the total it was given", () => {
  render(<OrderItems order={order({ districtFee: undefined })} />);
  // ٤٬٧٩٥ products + ٩٥ sellers' delivery, and no district line at all.
  expect(document.querySelector(".order-total")?.textContent).toContain("4,890");
  expect(screen.queryByText(/District fee/)).toBeNull();
});

it("an order that carries the district fee shows it from its own amount", () => {
  render(<OrderItems order={order({ districtFee: 3500 })} />);
  const row = screen.getByText(/District fee/).parentElement;
  expect(row?.textContent).toContain("المعادي");
  expect(row?.textContent).toContain("35");
  // ٤٬٧٩٥ + ٩٥ + ٣٥ = ٤٬٩٢٥
  expect(document.querySelector(".order-total")?.textContent).toContain("4,925");
});

it("shows the fee the order recorded, not the fee the shop charges today", () => {
  // The shop's current rate for the district the order went to, read from the same delivery book
  // the checkout prices from, and deliberately different from what this order was charged.
  const zone = store.snapshot().zones.find((row) => row.name === "المعادي" || row.ar === "المعادي");
  const today = zone?.fee ?? 3500;
  const recorded = today + 1000;
  render(
    <OrderItems order={order({ districtFee: recorded, delivery: { ...(order({}).delivery!), district: "المعادي" } })} />,
  );
  const row = screen.getByText(/District fee/).parentElement;
  // The recorded amount, not the shop's current one: an old order reads what it was charged.
  expect(row?.textContent).toContain(String(recorded / 100));
  expect(row?.textContent).not.toContain(String(today / 100));
  expect(document.querySelector(".order-total")?.textContent).toContain(
    String((479500 + 9500 + recorded) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, ","),
  );
});

it("shows the total the order recorded, not a sum the screen makes up", () => {
  // The order records what it charged. Even when the parts would add to something else - a fee
  // edited afterwards, a line repriced - the screen shows the recorded number.
  render(<OrderItems order={order({ districtFee: 3500, grandTotal: 480000 })} />);
  expect(document.querySelector(".order-total")?.textContent).toContain("4,800");
});

it("counts the district's fee in what the order was worth", () => {
  // A customer's spend is the lines plus every delivery charge on the order, and the district's
  // fee is one of them; leaving it out would under-report what the buyer paid.
  expect(orderValue(order({ districtFee: undefined }))).toBe(479500 + 9500);
  expect(orderValue(order({ districtFee: 3500 }))).toBe(479500 + 9500 + 3500);
});

it("a pre-migration order keeps the district money inside its delivery line", () => {
  // The shape the old code wrote for a fee-less seller: the area's 35 was charged inside that
  // shipment's delivery fee, and there was no district fee column to record it in. The page must
  // keep showing that money where it was charged, and must not invent a district line from
  // today's settings.
  render(<OrderItems order={order({ deliveryFee: 3500, districtFee: undefined })} />);
  const delivery = screen.getByText("Delivery fee").parentElement;
  expect(delivery?.textContent).toContain("35");
  expect(screen.queryByText(/District fee/)).toBeNull();
  // ٤٬٧٩٥ + ٣٥ = ٤٬٨٣٠, which is what the buyer paid.
  expect(document.querySelector(".order-total")?.textContent).toContain("4,830");
});
