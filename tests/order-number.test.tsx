// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { OrderCard } from "@shop/shared/features/orders/presentation/widgets/OrderCard";
import { OrderItems } from "@shop/shared/features/orders/presentation/widgets/OrderItems";
import { OrderShipmentsSection } from "@shop/shared/features/orders/presentation/sections/OrderShipmentsSection";
import { useShopStore } from "@shop/shared/state/shop_store";
import { orderFromApi } from "@shop/shared/features/orders/data/data_source/remote/order_mapping";
import { store } from "@shop/shared/data/shop_storage";
import { signInAs } from "./session";

/**
 * The order a buyer reads is the number the shop gave it.
 *
 * Both screens printed the raw id - "طلب #cmydi6it60005nz49atunufwa" - which is a database key,
 * and in a right-to-left layout the hash landed on the wrong side of it. The number is what a
 * buyer reads to somebody on the phone, writes on a delivery note or quotes in an email, and it
 * travels in the same response.
 */

const payload = {
  id: "cmydi6it60005nz49atunufwa",
  number: "KC-20270101-4872A8",
  stage: "PROCESSING" as const,
  placedBy: { id: "cust-1", name: "Man Atef", phone: "+201557667950" },
  address: {
    recipient: "Man Atef",
    phone: "+201557667950",
    country: "Egypt",
    city: "Cairo",
    district: "المعادي",
    address: "12 Nile Street",
    notes: "",
  },
  shipments: [
    {
      id: "shp-1",
      supplier: {
        id: "kelancare-supply",
        name: "KelanCare Supply",
        ar: "كيلان كير سبلاي",
        initials: "KS",
        fee: null,
        prepDays: 1,
        rating: 4.5,
        area: "Cairo",
        returnWindowDays: 14,
        returnPolicy: "Unopened items in their original packaging.",
        returnPolicyAr: "المنتجات غير المفتوحة بغلافها الأصلي.",
        status: "ACTIVE" as const,
      },
      stage: "PROCESSING" as const,
      deliveryFee: 4500,
      subtotal: 298000,
      lines: [
        {
          id: "line-1",
          offerId: "cmydg9b59001tnzsmg4w0hbn1",
          productId: "p-bien-air-turbine-handpiece",
          name: "Bien-Air Turbine Handpiece",
          ar: "قيبضة توربين",
          brand: "Bien-Air",
          image: null,
          packLabel: null,
          options: {},
          unitPrice: 298000,
          quantity: 1,
          lineTotal: 298000,
          taxBps: null,
          taxAmount: null,
          reviewed: false,
        },
      ],
      shippedAt: null,
      deliveredAt: null,
      receivedAt: null,
      version: 1,
    },
  ],
  cases: [],
  paymentMethod: "COD" as const,
  paymentState: "NONE" as const,
  subtotal: 298000,
  discountTotal: 0,
  taxTotal: 0,
  deliveryFee: 4500,
  grandTotal: 302500,
  currency: "EGP" as const,
  selfCancelUntil: null,
  cancelledAt: null,
  createdAt: "2027-01-01T20:16:00.000Z",
  version: 1,
};

beforeEach(() => {
  signInAs("customer");
  store.send("reset", store.snapshot());
  useShopStore.setState({ screen: { status: "success", shop: store.snapshot() } });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(cleanup);

it("names the order by its number, not by its id", async () => {
  const order = orderFromApi(payload as never);
  render(<OrderCard order={order} open={() => undefined} />);
  // The card is the row a buyer scans: the number, never the key.
  expect(screen.getByText(/KC-20270101-4872A8/)).toBeTruthy();
  expect(document.body.textContent).not.toContain(payload.id);
});

it("falls back to the id when the shop sent no number", () => {
  const order = { ...orderFromApi(payload as never), number: undefined };
  render(<OrderCard order={order} open={() => undefined} />);
  expect(screen.getByText(/#cmydi6it60005nz49atunufwa/)).toBeTruthy();
});

it("draws the line with no photograph, the way the catalogue does", () => {
  // The API's order lines carry an image storage key the storefront cannot load. The line must
  // draw the empty frame the catalogue draws - not slot zero of the sample photo sheet, which is
  // a photograph of a different product.
  const order = orderFromApi(payload as never);
  const { container } = render(<OrderItems order={order} detail />);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector(".photo-empty")).not.toBeNull();
});

it("draws the line with no product id in its label", () => {
  const order = orderFromApi(payload as never);
  render(<OrderItems order={order} detail />);
  expect(document.body.textContent).not.toContain("p-bien-air-turbine-handpiece");
  expect(screen.getByText(/قيبضة توربين|Bien-Air Turbine Handpiece/)).toBeTruthy();
});

it("names the seller in the shipments block and prints no offer id", () => {
  const order = orderFromApi(payload as never);
  render(<OrderShipmentsSection order={order} role="admin" />);
  const text = document.body.textContent ?? "";
  // The seller's own name, as the order carries it - never the id the order keys on.
  expect(text).toContain("KelanCare Supply");
  expect(text).not.toContain("kelancare-supply");
  // And no offer id anywhere a buyer reads.
  expect(text).not.toContain("cmydg9b59001tnzsmg4w0hbn1");
});
