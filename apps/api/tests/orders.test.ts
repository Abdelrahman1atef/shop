// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { ORDER_CONTRACT_VERSION, orderSchema } from "@shop/contract/orders";
import { buildApp } from "../src/app";
import { disconnect, db } from "../src/db";
import { readEnv } from "../src/env";
import { hashPassword } from "../src/auth/password";
import { resetLimits } from "../src/http/rate_limit";
import { createSession } from "../src/auth/session";

/**
 * F2.6: an order is created on the server, persisted, read back, and the shelf moves with it.
 *
 * These run against the real database the CI job provides, because every rule here is a
 * database rule: a transaction that either writes everything or nothing, a row lock that
 * serialises two buyers, and a unique key that turns a double submit into one order. A mocked
 * database would pass all of them and prove none.
 */
const url = process.env.DATABASE_URL;
const env = url ? readEnv({ ...process.env, NODE_ENV: "test", DATABASE_URL: url }) : null;
const prisma = db(url);
let app: FastifyInstance;

const stamp = Date.now();
const ids = {
  country: `country-${stamp}`,
  city: `city-${stamp}`,
  area: `area-${stamp}`,
  category: `cat-${stamp}`,
  supplierA: `sup-a-${stamp}`,
  supplierB: `sup-b-${stamp}`,
  product: `p-${stamp}`,
  productHidden: `p-hidden-${stamp}`,
  productRace: `p-race-${stamp}`,
  offerA: `offer-a-${stamp}`,
  offerB: `offer-b-${stamp}`,
  offerPack: `offer-pack-${stamp}`,
  offerHidden: `offer-hidden-${stamp}`,
  offerRace: `offer-race-${stamp}`,
};
const names = {
  country: `Testland ${stamp}`,
  city: `Test City ${stamp}`,
  area: `Test Area ${stamp}`,
};
const emails = {
  buyer: `orders-${stamp}@example.com`,
  other: `orders-other-${stamp}@example.com`,
};
const keys = (name: string) => `order-key-${stamp}-${name}`;

/** A supplier fee on A, none on B, so one order shows both the seller's fee and the area's. */
const FEE_A = 4500;
const FEE_AREA = 3500;

type Buyer = { userId: string; profileId: string; handle: string; csrf: string };

let buyer: Buyer;
let other: Buyer;

async function makeBuyer(email: string, name: string, index: number): Promise<Buyer> {
  // One number per buyer, derived from the run so two runs on one database do not collide and
  // the two buyers of this run do not collide with each other.
  const phone = `+2012${String(stamp).slice(-7)}${index}`;
  const user = await prisma.user.create({
    data: {
      email,
      role: "CUSTOMER",
      status: "ACTIVE",
      passwordHash: await hashPassword("Correct#2026"),
      phone,
    },
  });
  const profile = await prisma.customerProfile.create({
    data: { userId: user.id, name, phone },
  });
  const issued = await createSession(prisma, { userId: user.id, app: "customer" });
  return { userId: user.id, profileId: profile.id, handle: issued.handle, csrf: issued.csrf };
}

function cookieFor(who: Buyer) {
  return `kc-customer-session=${who.handle}; kc-customer-csrf=${who.csrf}`;
}

function address(overrides: Record<string, unknown> = {}) {
  return {
    recipient: "Nile Smile Clinic",
    phone: "+201010000000",
    country: names.country,
    city: names.city,
    district: names.area,
    address: "12 Nile Street, floor 3",
    notes: "",
    ...overrides,
  };
}

function orderBody(
  lines: Record<string, unknown>[],
  overrides: Record<string, unknown> = {},
) {
  return {
    // Every request a current client builds names the contract version it was written against;
    // a test that wants a stale client overrides it.
    contractVersion: ORDER_CONTRACT_VERSION,
    address: address(),
    rememberAddress: false,
    paymentMethod: "COD",
    expectedGrandTotal: 0,
    lines,
    ...overrides,
  };
}

type PostOptions = { who?: Buyer; key?: string; csrf?: string | null };

async function postOrder(body: unknown, options: PostOptions = {}) {
  const who = options.who ?? buyer;
  const csrf = options.csrf === null ? undefined : (options.csrf ?? who.csrf);
  return app.inject({
    method: "POST",
    url: "/api/v1/orders",
    payload: JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      cookie: cookieFor(who),
      ...(csrf ? { "x-csrf-token": csrf } : {}),
      ...(options.key ? { "idempotency-key": options.key } : {}),
    },
  });
}

async function getOrder(id: string, who: Buyer = buyer) {
  return app.inject({
    method: "GET",
    url: `/api/v1/orders/${encodeURIComponent(id)}`,
    headers: { cookie: cookieFor(who) },
  });
}

const orderCount = () =>
  prisma.order.count({ where: { customerId: { in: [buyer?.profileId, other?.profileId] } } });

const stockOf = async (offerId: string) =>
  (await prisma.offer.findUniqueOrThrow({ where: { id: offerId } })).stock;

beforeEach(() => {
  // The route limits one caller to twenty orders a minute. Every test starts with a fresh count
  // so the suite tests the route and not the counter.
  resetLimits();
});

beforeAll(async () => {
  if (!env) return;
  app = await buildApp(env);
  await app.ready();

  await prisma.country.create({
    data: {
      id: ids.country,
      nameEn: names.country,
      nameAr: names.country,
      cities: {
        create: {
          id: ids.city,
          nameEn: names.city,
          nameAr: names.city,
          areas: {
            create: {
              id: ids.area,
              nameEn: names.area,
              nameAr: names.area,
              fee: BigInt(FEE_AREA),
            },
          },
        },
      },
    },
  });
  await prisma.category.create({
    data: {
      id: ids.category,
      nameEn: "Order Tests",
      nameAr: "اختبار الطلبات",
      template: "Order Tests",
      listed: true,
    },
  });
  await prisma.supplier.create({
    data: {
      id: ids.supplierA,
      name: "Order Supplier A",
      nameAr: "مورد أ",
      initials: "OA",
      fee: BigInt(FEE_A),
      area: "Cairo",
      policy: "Test",
      returnPolicy: "Test",
      returnPolicyAr: "اختبار",
      status: "ACTIVE",
    },
  });
  await prisma.supplier.create({
    data: {
      id: ids.supplierB,
      name: "Order Supplier B",
      nameAr: "مورد ب",
      initials: "OB",
      fee: null,
      area: "Giza",
      policy: "Test",
      returnPolicy: "Test",
      returnPolicyAr: "اختبار",
      status: "ACTIVE",
    },
  });

  const product = (id: string, name: string) => ({
    id,
    categoryId: ids.category,
    supplierId: ids.supplierA,
    nameEn: name,
    nameAr: `${name} بالعربي`,
    brand: `ZzOrder${stamp}`,
    specs: [],
    status: "PUBLISHED" as const,
  });
  await prisma.product.create({ data: product(ids.product, "Order Test Composite") });
  await prisma.product.create({ data: product(ids.productHidden, "Order Test Hidden") });
  await prisma.product.create({ data: product(ids.productRace, "Order Test Last Unit") });

  await prisma.offer.create({
    data: {
      id: ids.offerA,
      productId: ids.product,
      supplierId: ids.supplierA,
      price: 125_000n,
      stock: 50,
      packSize: 0,
      status: "PUBLISHED",
    },
  });
  await prisma.offer.create({
    data: {
      id: ids.offerB,
      productId: ids.product,
      supplierId: ids.supplierB,
      price: 130_000n,
      stock: 30,
      packSize: 0,
      status: "PUBLISHED",
    },
  });
  await prisma.offer.create({
    data: {
      id: ids.offerPack,
      productId: ids.product,
      supplierId: ids.supplierA,
      price: 900_000n,
      stock: 5,
      packSize: 12,
      status: "PUBLISHED",
    },
  });
  await prisma.offer.create({
    data: {
      id: ids.offerHidden,
      productId: ids.productHidden,
      supplierId: ids.supplierA,
      price: 100_000n,
      stock: 10,
      packSize: 0,
      status: "HIDDEN",
    },
  });
  await prisma.offer.create({
    data: {
      id: ids.offerRace,
      productId: ids.productRace,
      supplierId: ids.supplierA,
      price: 50_000n,
      stock: 1,
      packSize: 0,
      status: "PUBLISHED",
    },
  });

  buyer = await makeBuyer(emails.buyer, "Order Test Buyer", 1);
  other = await makeBuyer(emails.other, "Another Buyer", 2);
});

afterAll(async () => {
  if (!env) return;
  const profileIds = [buyer?.profileId, other?.profileId].filter(Boolean) as string[];
  const userIds = [buyer?.userId, other?.userId].filter(Boolean) as string[];
  await prisma.order.deleteMany({ where: { customerId: { in: profileIds } } });
  await prisma.offer.deleteMany({
    where: { id: { in: [ids.offerA, ids.offerB, ids.offerPack, ids.offerHidden, ids.offerRace] } },
  });
  await prisma.product.deleteMany({
    where: { id: { in: [ids.product, ids.productHidden, ids.productRace] } },
  });
  await prisma.supplier.deleteMany({ where: { id: { in: [ids.supplierA, ids.supplierB] } } });
  await prisma.category.deleteMany({ where: { id: ids.category } });
  await prisma.address.deleteMany({ where: { customerId: { in: profileIds } } });
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.customerProfile.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.country.deleteMany({ where: { id: ids.country } });
  await prisma.idempotencyKey.deleteMany({ where: { key: { startsWith: `order-key-${stamp}` } } });
  await app.close();
  await disconnect();
});

describe.skipIf(!url)("placing an order", () => {
  it("writes the order, its shipment and its line, and takes the units off the shelf", async () => {
    const before = await stockOf(ids.offerA);
    const response = await postOrder(
      // Two of offer A: 2 × 125000 = 250000, plus the seller's own fee of 4500.
      orderBody([{ offerId: ids.offerA, quantity: 2 }], { expectedGrandTotal: 250_000 + FEE_A + FEE_AREA }),
      { key: keys("main") },
    );
    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.status).toBe(true);

    // The response is the contract's order, not a database row: the client validates it with
    // the same schema the API answers with.
    const order = orderSchema.parse(body.data);
    expect(order.number).toMatch(/^KC-\d{8}-[0-9A-F]{6}$/);
    expect(order.subtotal).toBe(250_000);
    // The seller's own fee, and the district's fee as its own amount on the order.
    expect(order.deliveryFee).toBe(FEE_A);
    expect(order.districtFee).toBe(FEE_AREA);
    expect(order.grandTotal).toBe(250_000 + FEE_A + FEE_AREA);
    expect(order.taxTotal).toBe(0);
    expect(order.currency).toBe("EGP");
    expect(order.stage).toBe("PROCESSING");
    expect(order.paymentMethod).toBe("COD");
    expect(order.paymentState).toBe("NONE");
    expect(order.placedBy.id).toBe(buyer.profileId);
    expect(order.address.district).toBe(names.area);
    expect(order.selfCancelUntil).not.toBeNull();
    expect(order.shipments).toHaveLength(1);
    expect(order.shipments[0].supplier.id).toBe(ids.supplierA);
    expect(order.shipments[0].deliveryFee).toBe(FEE_A);
    expect(order.shipments[0].lines).toHaveLength(1);
    expect(order.shipments[0].lines[0].unitPrice).toBe(125_000);
    expect(order.shipments[0].lines[0].quantity).toBe(2);
    expect(order.shipments[0].lines[0].lineTotal).toBe(250_000);
    expect(order.shipments[0].lines[0].name).toBe("Order Test Composite");

    // Persisted, not just answered: the rows are there, and the shelf moved by exactly two.
    const stored = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { shipments: { include: { lines: true } }, lines: true },
    });
    expect(stored.customerId).toBe(buyer.profileId);
    expect(stored.shipments).toHaveLength(1);
    expect(stored.lines).toHaveLength(1);
    expect(stored.grandTotal).toBe(BigInt(250_000 + FEE_A + FEE_AREA));
    expect(await stockOf(ids.offerA)).toBe(before - 2);
    const product = await prisma.product.findUniqueOrThrow({ where: { id: ids.product } });
    expect(product.sales).toBeGreaterThanOrEqual(2);
  });

  it("prices every line from its own offer, whatever the browser says the price is", async () => {
    const response = await postOrder(
      // The request carries a price of one piastre and a name of its own choosing. Neither is
      // read: the offer's 125000 is what the line costs, and the offer's name is what is kept.
      orderBody(
        [
          {
            offerId: ids.offerA,
            quantity: 1,
            unitPrice: 1,
            price: 1,
            name: "Free composite",
            lineTotal: 1,
          },
        ],
        { expectedGrandTotal: 125_000 + FEE_A + FEE_AREA },
      ),
      { key: keys("client-price") },
    );
    expect(response.statusCode).toBe(201);
    const order = orderSchema.parse(response.json().data);
    expect(order.subtotal).toBe(125_000);
    expect(order.grandTotal).toBe(125_000 + FEE_A + FEE_AREA);
    expect(order.shipments[0].lines[0].unitPrice).toBe(125_000);
    expect(order.shipments[0].lines[0].name).toBe("Order Test Composite");
  });

  it("splits one order into a shipment per seller, each with its own fee", async () => {
    const response = await postOrder(
      orderBody(
        [
          { offerId: ids.offerA, quantity: 1 },
          { offerId: ids.offerB, quantity: 1 },
        ],
        // Seller A charges 4500 and seller B charges nothing; the area's 3500 is the order's own
        // district fee, charged once for the address.
        { expectedGrandTotal: 125_000 + 130_000 + FEE_A + FEE_AREA },
      ),
      { key: keys("two-sellers") },
    );
    expect(response.statusCode).toBe(201);
    const order = orderSchema.parse(response.json().data);
    expect(order.shipments).toHaveLength(2);
    const bySeller = new Map(order.shipments.map((shipment) => [shipment.supplier.id, shipment]));
    expect(bySeller.get(ids.supplierA)?.deliveryFee).toBe(FEE_A);
    // A seller that charges no delivery fee charges none: the district's fee is the order's own
    // charge, and folding it into this shipment would charge it twice.
    expect(bySeller.get(ids.supplierB)?.deliveryFee).toBe(0);
    expect(order.deliveryFee).toBe(FEE_A);
    expect(order.districtFee).toBe(FEE_AREA);
    expect(order.grandTotal).toBe(125_000 + 130_000 + FEE_A + FEE_AREA);
  });

  it("charges the district's fee once, as its own amount, and takes it from configuration", async () => {
    const response = await postOrder(
      // A body that carries its own idea of the fee: the server must price from the area's row,
      // never from what the request says the fee is.
      orderBody(
        [
          { offerId: ids.offerA, quantity: 1 },
          { offerId: ids.offerB, quantity: 1 },
        ],
        {
          expectedGrandTotal: 125_000 + 130_000 + FEE_A + FEE_AREA,
          districtFee: 1,
        },
      ),
      { key: keys("district-once") },
    );
    expect(response.statusCode).toBe(201);
    const order = orderSchema.parse(response.json().data);

    // Its own amount, and the amount the area carries rather than the one the body named.
    expect(order.districtFee).toBe(FEE_AREA);
    expect(order.grandTotal).toBe(order.subtotal + order.deliveryFee + order.districtFee);
    // Once: what is left after the products and the sellers' fees is the district's fee, alone.
    expect(order.grandTotal - order.subtotal - order.deliveryFee).toBe(FEE_AREA);
    // Not once per shipment and not once per line: the shipments carry the sellers' fees only.
    expect(order.shipments).toHaveLength(2);
    expect(order.shipments.reduce((sum, shipment) => sum + shipment.deliveryFee, 0)).toBe(
      order.deliveryFee,
    );
  });

  it("charges the district's fee once when the same request is submitted twice", async () => {
    const key = keys("district-replay");
    const body = orderBody([{ offerId: ids.offerA, quantity: 1 }], {
      expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
    });
    const first = await postOrder(body, { key });
    // The retry a double click or a lost response sends: same key, same body.
    const second = await postOrder(body, { key });
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    const a = orderSchema.parse(first.json().data);
    const b = orderSchema.parse(second.json().data);
    // The stored answer, not a second order: same id, same total, one district fee.
    expect(b.id).toBe(a.id);
    expect(b.grandTotal).toBe(a.grandTotal);
    expect(b.districtFee).toBe(FEE_AREA);
    expect(await prisma.order.count({ where: { number: a.number } })).toBe(1);
    expect(
      await prisma.order.count({ where: { customerId: buyer.profileId, id: a.id } }),
    ).toBe(1);
  });

  it("refuses a request from a client that does not know this version, before pricing", async () => {
    const key = keys("stale-version");
    const response = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 1 }], {
        expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
        contractVersion: 1,
      }),
      { key },
    );
    // Its own code and its own status, so a stale client is not mistaken for a changed cart.
    expect(response.statusCode).toBe(426);
    expect(response.json().code).toBe("VERSION_MISMATCH");
    // Refused before a key was claimed and before anything was priced. The unique constraint is
    // (key, route), so the lookup names the route rather than the key alone.
    expect(
      await prisma.idempotencyKey.findFirst({ where: { key, route: "POST /api/v1/orders" } }),
    ).toBeNull();
  });

  it("refuses a request with no version field at all, before validation could call it invalid", async () => {
    const body = orderBody([{ offerId: ids.offerA, quantity: 1 }], {
      expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
    }) as { contractVersion?: number };
    // Genuinely absent, not undefined and not defaulted by the helper.
    delete body.contractVersion;
    expect("contractVersion" in body).toBe(false);

    const response = await postOrder(body, { key: keys("no-version") });
    // 426, not 422: the version check runs on the real route before validation could object to
    // a missing field, which is the difference this case exists to prove.
    expect(response.statusCode).toBe(426);
    expect(response.json().code).toBe("VERSION_MISMATCH");
  });

  it("leaves nothing behind when it refuses a checkout, and the retry runs", async () => {
    const key = keys("refused-nothing");
    const before = await stockOf(ids.offerA);
    const ordersBefore = await prisma.order.count({ where: { customerId: buyer.profileId } });

    // A total that does not match what the server prices: the ordinary cart-changed refusal.
    const refused = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 1 }], { expectedGrandTotal: 1_000 }),
      { key },
    );
    expect(refused.statusCode).toBe(409);
    expect(refused.json().code).toBe("CONFLICT");

    // No order, no shipment, no stock movement, no fee recorded.
    expect(await prisma.order.count({ where: { customerId: buyer.profileId } })).toBe(ordersBefore);
    expect(await stockOf(ids.offerA)).toBe(before);
    // The key is free, so the retry runs instead of replaying the refusal.
    expect(
      await prisma.idempotencyKey.findFirst({ where: { key, route: "POST /api/v1/orders" } }),
    ).toBeNull();

    const retried = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 1 }], {
        expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
      }),
      { key },
    );
    expect(retried.statusCode).toBe(201);
    const order = orderSchema.parse(retried.json().data);
    expect(order.districtFee).toBe(FEE_AREA);
    expect(await prisma.order.count({ where: { customerId: buyer.profileId } })).toBe(
      ordersBefore + 1,
    );
  });

  it("sells a pack as the pack offer it names", async () => {
    const before = await stockOf(ids.offerPack);
    const response = await postOrder(
      orderBody([{ offerId: ids.offerPack, quantity: 1, packSize: 12 }], {
        expectedGrandTotal: 900_000 + FEE_A + FEE_AREA,
      }),
      { key: keys("pack") },
    );
    expect(response.statusCode).toBe(201);
    const order = orderSchema.parse(response.json().data);
    expect(order.subtotal).toBe(900_000);
    expect(await stockOf(ids.offerPack)).toBe(before - 1);
  });

  it("refuses a line whose pack is not the offer's pack", async () => {
    const response = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 1, packSize: 12 }], {
        expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
      }),
      { key: keys("wrong-pack") },
    );
    expect(response.statusCode).toBe(422);
    expect(response.json().code).toBe("VALIDATION_ERROR");
  });

  it("remembers the address when the buyer asks, and makes the first one the default", async () => {
    const before = await prisma.address.count({ where: { customerId: other.profileId } });
    const response = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 1 }], {
        expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
        rememberAddress: true,
      }),
      { who: other, key: keys("remember") },
    );
    expect(response.statusCode).toBe(201);
    const saved = await prisma.address.findMany({ where: { customerId: other.profileId } });
    expect(saved).toHaveLength(before + 1);
    expect(saved.find((row) => row.isDefault)?.district).toBe(names.area);
  });
});

describe.skipIf(!url)("reading an order back", () => {
  it("returns the order the buyer placed, in the same shape", async () => {
    const created = orderSchema.parse(
      (
        await postOrder(
          orderBody([{ offerId: ids.offerB, quantity: 1 }], {
            expectedGrandTotal: 130_000 + FEE_AREA,
          }),
          { key: keys("read-back") },
        )
      ).json().data,
    );
    const response = await getOrder(created.id);
    expect(response.statusCode).toBe(200);
    const read = orderSchema.parse(response.json().data);
    expect(read).toEqual(created);
  });

  it("lists the buyer's own orders, newest first", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/orders?page=1&perPage=50",
      headers: { cookie: cookieFor(buyer) },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json().data;
    expect(body.total).toBeGreaterThanOrEqual(2);
    expect(body.orders.every((order: { placedBy: { id: string } }) => order.placedBy.id === buyer.profileId)).toBe(true);
    const dates = body.orders.map((order: { createdAt: string }) => order.createdAt);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it("answers another customer's order exactly as one that does not exist", async () => {
    const created = orderSchema.parse(
      (
        await postOrder(
          orderBody([{ offerId: ids.offerA, quantity: 1 }], {
            expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
          }),
          { key: keys("not-yours") },
        )
      ).json().data,
    );
    const response = await getOrder(created.id, other);
    expect(response.statusCode).toBe(404);
    expect(response.json().code).toBe("NOT_FOUND");
    const missing = await getOrder("no-such-order");
    expect(missing.statusCode).toBe(404);
    expect(missing.json().code).toBe("NOT_FOUND");
  });

  it("refuses a read with no session at all", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/orders" });
    expect(response.statusCode).toBe(401);
    expect(response.json().code).toBe("UNAUTHENTICATED");
  });
});

describe.skipIf(!url)("what the write path refuses", () => {
  it("refuses a request with no session", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/orders",
      payload: JSON.stringify(orderBody([{ offerId: ids.offerA, quantity: 1 }])),
      headers: { "content-type": "application/json" },
    });
    expect(response.statusCode).toBe(401);
  });

  it("refuses a request without the CSRF header the cookie has to be echoed in", async () => {
    const response = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 1 }], {
        expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
      }),
      { key: keys("no-csrf"), csrf: null },
    );
    expect(response.statusCode).toBe(403);
    expect(response.json().code).toBe("FORBIDDEN");
  });

  it("refuses an offer that is not on the shelf, and writes nothing", async () => {
    const before = await orderCount();
    const response = await postOrder(
      orderBody([{ offerId: ids.offerHidden, quantity: 1 }], {
        expectedGrandTotal: 100_000 + FEE_A + FEE_AREA,
      }),
      { key: keys("hidden") },
    );
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/no longer offered/);
    expect(await orderCount()).toBe(before);
    expect(await stockOf(ids.offerHidden)).toBe(10);
  });

  it("refuses an offer id that does not exist", async () => {
    const response = await postOrder(
      orderBody([{ offerId: `offer-missing-${stamp}`, quantity: 1 }], {
        expectedGrandTotal: 1000,
      }),
      { key: keys("missing") },
    );
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/no longer offered/);
  });

  it("refuses more units than the shelf holds, and leaves the shelf alone", async () => {
    const before = await stockOf(ids.offerB);
    const response = await postOrder(
      orderBody([{ offerId: ids.offerB, quantity: before + 1 }], {
        expectedGrandTotal: 130_000 * (before + 1) + FEE_AREA,
      }),
      { key: keys("too-many") },
    );
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/available quantity/);
    expect(await stockOf(ids.offerB)).toBe(before);
  });

  it("counts two lines of the same offer together against the shelf", async () => {
    // Two lines of one unit each are fine; two lines that together ask for more than there is
    // are not, and checking each line on its own would let them through.
    const before = await stockOf(ids.offerB);
    const response = await postOrder(
      orderBody(
        [
          { offerId: ids.offerB, quantity: before },
          { offerId: ids.offerB, quantity: 1, options: { Shade: "A2" } },
        ],
        { expectedGrandTotal: 130_000 * (before + 1) + FEE_AREA },
      ),
      { key: keys("split-lines") },
    );
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/available quantity/);
    expect(await stockOf(ids.offerB)).toBe(before);
  });

  it("refuses a total that is not the total it computed", async () => {
    const before = await orderCount();
    const response = await postOrder(
      // The screen said 1000; the server's own arithmetic says 129500.
      orderBody([{ offerId: ids.offerA, quantity: 1 }], { expectedGrandTotal: 1000 }),
      { key: keys("wrong-total") },
    );
    expect(response.statusCode).toBe(409);
    expect(response.json().code).toBe("CONFLICT");
    expect(response.json().message).toMatch(/total changed/);
    expect(await orderCount()).toBe(before);
  });

  it("refuses a location with no delivery fee", async () => {
    const response = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 1 }], {
        expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
        address: address({ district: `Nowhere ${stamp}` }),
      }),
      { key: keys("no-zone") },
    );
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/Delivery is unavailable/);
  });

  it("refuses a transfer, because the payment methods are not settled in the contract", async () => {
    const before = await orderCount();
    const response = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 1 }], {
        expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
        paymentMethod: "TRANSFER",
      }),
      { key: keys("transfer") },
    );
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/payment methods are not settled/);
    expect(await orderCount()).toBe(before);
  });

  it("refuses a bundle line, which has a write path of its own", async () => {
    const response = await postOrder(
      orderBody([{ bundleId: `bundle-${stamp}`, quantity: 1 }], {
        expectedGrandTotal: 1000,
      }),
      { key: keys("bundle") },
    );
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/Bundles cannot be ordered/);
  });

  it("refuses an empty order", async () => {
    const response = await postOrder(orderBody([]), { key: keys("empty") });
    expect(response.statusCode).toBe(422);
    expect(response.json().code).toBe("VALIDATION_ERROR");
  });
});

describe.skipIf(!url)("a double submit", () => {
  it("answers the second send of one key with the first order, and creates one order", async () => {
    const body = orderBody([{ offerId: ids.offerA, quantity: 1 }], {
      expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
    });
    const first = await postOrder(body, { key: keys("double") });
    const second = await postOrder(body, { key: keys("double") });
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    const one = orderSchema.parse(first.json().data);
    const two = orderSchema.parse(second.json().data);
    expect(two.id).toBe(one.id);
    expect(
      await prisma.order.count({ where: { id: one.id } }),
    ).toBe(1);
  });

  it("refuses one key used for two different requests", async () => {
    const key = keys("reused");
    const first = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 1 }], {
        expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
      }),
      { key },
    );
    expect(first.statusCode).toBe(201);
    const second = await postOrder(
      orderBody([{ offerId: ids.offerA, quantity: 2 }], {
        expectedGrandTotal: 250_000 + FEE_A + FEE_AREA,
      }),
      { key },
    );
    expect(second.statusCode).toBe(422);
    expect(second.json().code).toBe("IDEMPOTENCY_KEY_REUSED");
  });

  it("creates one order when both sends arrive together", async () => {
    const body = orderBody([{ offerId: ids.offerA, quantity: 1 }], {
      expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
    });
    const [first, second] = await Promise.all([
      postOrder(body, { key: keys("race-same") }),
      postOrder(body, { key: keys("race-same") }),
    ]);
    expect([first.statusCode, second.statusCode]).toEqual([201, 201]);
    const ids_ = [
      orderSchema.parse(first.json().data).id,
      orderSchema.parse(second.json().data).id,
    ];
    expect(new Set(ids_).size).toBe(1);
    expect(await prisma.order.count({ where: { id: ids_[0] } })).toBe(1);
  });
});

describe.skipIf(!url)("a response lost after the order committed", () => {
  it("answers the retry with the order it already placed, and does not place a second", async () => {
    const before = await stockOf(ids.offerA);
    const beforeCount = await orderCount();
    const original = prisma.$transaction.bind(prisma);
    let lost = false;
    // The order commits and settles its key inside the transaction, and then the response is
    // lost. This is the window where a naive guard frees the key and the retry buys again.
    const spy = vi.spyOn(prisma, "$transaction").mockImplementation((async (...args: unknown[]) => {
      const result = await (original as unknown as (...a: unknown[]) => Promise<unknown>)(...args);
      if (!lost) {
        lost = true;
        throw new Error("the answer was lost after the commit");
      }
      return result;
    }) as never);

    const body = orderBody([{ offerId: ids.offerA, quantity: 1 }], {
      expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
    });
    // The order committed and the response was lost. The guard finds the committed answer
    // instead of freeing the key, so the caller is answered and nothing is bought twice.
    const dropped = await postOrder(body, { key: keys("commit-then-fail") });
    expect(dropped.statusCode).toBe(201);
    const order = orderSchema.parse(dropped.json().data);
    expect(order.subtotal).toBe(125_000);

    // The retry a browser sends after a lost response gets the same order back.
    const retried = await postOrder(body, { key: keys("commit-then-fail") });
    expect(retried.statusCode).toBe(201);
    expect(orderSchema.parse(retried.json().data).id).toBe(order.id);

    expect(await orderCount()).toBe(beforeCount + 1);
    expect(await stockOf(ids.offerA)).toBe(before - 1);
    spy.mockRestore();
  });
});

describe.skipIf(!url)("a key one buyer chose and another also sent", () => {
  it("refuses the second buyer instead of answering with the first buyer's order", async () => {
    const body = orderBody([{ offerId: ids.offerA, quantity: 1 }], {
      expectedGrandTotal: 125_000 + FEE_A + FEE_AREA,
    });
    const mine = await postOrder(body, { who: buyer, key: keys("shared-key") });
    expect(mine.statusCode).toBe(201);
    const theirs = await postOrder(body, { who: other, key: keys("shared-key") });
    expect(theirs.statusCode).toBe(422);
    expect(theirs.json().code).toBe("IDEMPOTENCY_KEY_REUSED");
    // No order, no address, no number: the failure envelope carries nothing of the first buyer's.
    expect(theirs.json().data).toBeNull();
  });
});

describe.skipIf(!url)("two buyers and the last unit", () => {
  it("sells it once and tells the other buyer there is none left", async () => {
    expect(await stockOf(ids.offerRace)).toBe(1);
    const body = orderBody([{ offerId: ids.offerRace, quantity: 1 }], {
      expectedGrandTotal: 50_000 + FEE_A + FEE_AREA,
    });
    // Two different keys, so idempotency is not what decides this: the row lock is.
    const [first, second] = await Promise.all([
      postOrder(body, { who: buyer, key: keys("race-a") }),
      postOrder(body, { who: other, key: keys("race-b") }),
    ]);
    const codes = [first.statusCode, second.statusCode].sort();
    expect(codes).toEqual([201, 422]);
    expect(await stockOf(ids.offerRace)).toBe(0);
    const sold = await prisma.orderLine.count({ where: { offerId: ids.offerRace } });
    expect(sold).toBe(1);
  });
});

describe.skipIf(!url)("the order route's own limit", () => {
  it("stops a caller after twenty requests in a minute", async () => {
    resetLimits();
    const body = orderBody([], { expectedGrandTotal: 0 });
    const codes: number[] = [];
    for (let attempt = 0; attempt < 21; attempt += 1) {
      codes.push((await postOrder(body, { key: keys(`limit-${attempt}`) })).statusCode);
    }
    expect(codes.slice(0, 20).every((code) => code === 422)).toBe(true);
    expect(codes[20]).toBe(429);
  });
});
