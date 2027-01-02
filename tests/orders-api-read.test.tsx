// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { orderListSchema, orderSchema } from "@shop/contract/orders";
import { orderFromApi } from "@shop/shared/features/orders/data/data_source/remote/order_mapping";
import { useAsyncAnswer } from "@shop/shared/features/orders/state/use_async_answer";
import { ok } from "@shop/core/result/result";
import { cartDeliveryFee } from "@shop/shared/domain/shipments";

/**
 * The order the API serves, read by the screens that draw it.
 *
 * The order detail and the order history were reading successfully and rendering as though they
 * were still loading: the API answers with a promise, the screens read the repository once and
 * kept their loading state, and nothing was listening when the answer arrived. The payload below
 * is the shape the API's own projection writes, with the numbers from a real placed order.
 */

const payload = {
  id: "cmydhx42n0005nz8k79h6i67k",
  number: "KC-20270101-4E72A5",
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
  districtFee: 3500,
  grandTotal: 306000,
  currency: "EGP" as const,
  selfCancelUntil: null,
  cancelledAt: null,
  createdAt: "2027-01-01T20:16:00.000Z",
  version: 1,
};

afterEach(cleanup);

it("accepts the order the API serves", () => {
  const parsed = orderSchema.safeParse(payload);
  expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
  const order = orderFromApi(payload as never);
  expect(order.id).toBe("cmydhx42n0005nz8k79h6i67k");
  expect(order.shipments?.[0].supplier).toBe("kelancare-supply");
  expect(order.shipments?.[0].items[0].price).toBe(298000);
});

it("accepts a list of them", () => {
  const parsed = orderListSchema.safeParse({ orders: [payload], total: 1 });
  expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
});

it("leaves the loading state when the answer arrives later", async () => {
  const { result } = renderHook(() =>
    useAsyncAnswer(() => Promise.resolve(ok(orderFromApi(payload as never))), []),
  );
  expect(result.current).toBeNull();
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current?.isOk()).toBe(true);
});

it("says an order could not be read instead of loading forever", async () => {
  const { result } = renderHook(() =>
    useAsyncAnswer(() => Promise.reject(new Error("not available")), []),
  );
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current?.isErr()).toBe(true);
});

it("charges one delivery fee per seller, which is what the server does", () => {
  const quote = cartDeliveryFee(
    [
      { id: "p-1", offerId: "o-1" },
      { id: "p-2", offerId: "o-2" },
    ],
    [
      { id: "p-1", offers: [{ id: "o-1", supplier: "sup-a" }] },
      { id: "p-2", offers: [{ id: "o-2", supplier: "sup-b" }] },
    ] as never,
    [
      { id: "sup-a", fee: undefined },
      { id: "sup-b", fee: 2000 },
    ] as never,
    4500,
    [],
  );
  expect(quote.shipments).toHaveLength(2);
  // The seller with no fee charges none; the district's fee is the 4,500, charged once.
  expect(quote.districtFee).toBe(4500);
  expect(quote.fee).toBe(2000 + 4500);
});
