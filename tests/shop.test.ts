import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import {
  parsePrice,
  shopSchema,
  total,
  type Details,
} from "@shop/shared/domain/shop";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
import { migrate } from "@shop/shared/data/migration/migrate";
import { cartDeliveryFee } from "@shop/shared/domain/shipments";
import { quote } from "@shop/shared/domain/delivery";
const data: Details = {
  name: "New mask",
  stock: 2,
  price: 12099,
  brand: "Sample",
  category: "Disposables",
  // A listing is created with the photo its seller uploaded, never with a sample image.
  image: "data:image/webp;base64,ZmFrZQ==",
};
const submit = { type: "save", role: "supplier", data } as const;
describe("Demo catalog", () => {
  it("validates the seed and parses decimal prices exactly", () => {
    expect(shopSchema.parse(seed())).toEqual(seed());
    expect(parsePrice("1.09")).toBe(109);
    expect(parsePrice("0.10")).toBe(10);
    expect(parsePrice("2.003")).toBe(0);
  });
  it("keeps new submissions private and rejects stale or repeated approvals", () => {
    const pending = apply(seed(), submit);
    const target = pending.products[0];
    expect(target.status).toBe("Pending");
    const approve = {
      type: "review",
      role: "admin",
      target,
      approve: true,
    } as const;
    const result = apply(pending, approve);
    expect(result.products[0].status).toBe("Published");
    expect(() => apply(result, approve)).toThrow(ShopError);
    expect(
      apply(result, { ...submit, existing: result.products[0] }).products[0]
        .status,
    ).toBe("Pending");
  });
  it("refuses review, visibility and settings from a supplier role", () => {
    const pending = apply(seed(), submit);
    const target = pending.products[0];
    expect(() =>
      apply(pending, {
        type: "review",
        role: "supplier",
        target,
        approve: true,
      }),
    ).toThrow(ShopError);
    expect(() =>
      apply(pending, { type: "visibility", role: "supplier", target }),
    ).toThrow(ShopError);
    expect(() =>
      apply(pending, {
        type: "setting",
        role: "supplier",
        key: "review",
        value: false,
      }),
    ).toThrow(ShopError);
  });
  it("allows correction after rejection", () => {
    const pending = apply(seed(), submit);
    const rejected = apply(pending, {
      type: "review",
      role: "admin",
      target: pending.products[0],
      approve: false,
      note: "Change name",
    });
    expect(rejected.products[0].note).toBe("Change name");
    const edit = apply(rejected, { ...submit, existing: rejected.products[0] });
    expect(edit.products[0].note).toBeUndefined();
    expect(edit.products[0].status).toBe("Pending");
  });
  it("allows automatic publishing while retaining the existing queue", () => {
    const shop = apply(seed(), {
      type: "setting",
      role: "admin",
      key: "review",
      value: false,
    });
    const result = apply(shop, submit);
    expect(result.products[0].status).toBe("Published");
    expect(result.products.filter((p) => p.status === "Pending")).toHaveLength(
      2,
    );
  });
  it("pauses submissions and edits while admin can still publish", () => {
    const shop = apply(seed(), {
      type: "setting",
      role: "admin",
      key: "submissions",
      value: false,
    });
    expect(() => apply(shop, submit)).toThrow(ShopError);
    expect(() =>
      apply(shop, { ...submit, existing: shop.products[0] }),
    ).toThrow(ShopError);
    expect(apply(shop, { ...submit, role: "admin" }).products[0].status).toBe(
      "Published",
    );
  });
  it("blocks foreign, hidden and invalid edits", () => {
    const shop = seed();
    expect(() =>
      apply(shop, {
        ...submit,
        existing: shop.products.find((p) => p.owner === "admin"),
      }),
    ).toThrow(ShopError);
    expect(() =>
      apply(shop, { ...submit, data: { ...data, price: 0 } }),
    ).toThrow(ShopError);
    const target = shop.products.find(
      (p) => p.owner === "supplier" && p.status === "Published",
    )!;
    const hidden = apply(shop, { type: "visibility", role: "admin", target });
    expect(() =>
      apply(hidden, {
        ...submit,
        existing: hidden.products.find((p) => p.id === target.id),
      }),
    ).toThrow(ShopError);
  });
});
describe("Demo orders", () => {
  const checkout = {
    type: "checkout",
    date: "2026-12-19",
    remember: true,
    delivery: {
      recipient: "Sara",
      phone: "01000000000",
      city: "Cairo",
      district: "Maadi",
      address: "12 Nile Street",
      notes: "",
    },
  } as const;
  it("updates stock and snapshots item prices once", () => {
    const shop = apply(seed(), checkout);
    expect(total(shop.orders[0].items)).toBe(150000);
    expect(shop.products.find((p) => p.id === "D101")?.stock).toBe(31);
    expect(() => apply(shop, checkout)).toThrow(ShopError);
    const edit = apply(shop, {
      ...submit,
      role: "admin",
      existing: shop.products.find((p) => p.id === "D101"),
    });
    expect(total(edit.orders[0].items)).toBe(150000);
  });
  it("prevents overselling or partially processing an unavailable cart", () => {
    const shop = seed();
    expect(() =>
      apply(shop, { type: "quantity", id: "D101", value: 33 }),
    ).toThrow(ShopError);
    const hidden = apply(shop, {
      type: "visibility",
      role: "admin",
      target: shop.products.find((p) => p.id === "D103")!,
    });
    expect(() => apply(hidden, checkout)).toThrow(ShopError);
    expect(hidden.products.find((p) => p.id === "D101")?.stock).toBe(32);
  });
  it("does not advance orders twice from a stale screen", () => {
    const action = {
      type: "advance",
      role: "admin",
      date: "2026-12-19T01:00:00.000Z",
      id: "1048",
      stage: "Processing",
    } as const;
    const shipped = apply(seed(), action);
    expect(shipped.orders[0].stage).toBe("Shipped");
    expect(() => apply(shipped, action)).toThrow(ShopError);
  });
});

describe("Marketplace checkout", () => {
  const checkout = (shop: ReturnType<typeof migrate>["shop"], date: string) =>
    apply(shop, {
      type: "checkout",
      date,
      delivery: {
        recipient: "Nour",
        phone: "+201000000000",
        city: "Cairo",
        district: shop.zones[0].name,
        address: "12 Nile Street",
        notes: "",
      },
    } as never);

  it("splits a two-supplier cart into one shipment per supplier, each with its own fee", () => {
    const base = migrate(seed()).shop;
    const zoneFee = base.zones[0].fee;
    const shop = {
      ...base,
      suppliers: base.suppliers!.map((supplier) =>
        supplier.id === "kelancare-supply" ? { ...supplier, fee: 1500 } : { ...supplier, fee: undefined },
      ),
      // One line from Kelancare's own listings and one from Nile's.
      cart: [
        { id: "D101", quantity: 1, offerId: "D101@kelancare-supply" },
        { id: "D102", quantity: 1, offerId: "D102@nile-supply" },
      ],
    };
    const order = checkout(shop, "2026-12-20T10:00:00.000Z").orders[0];
    expect(order.shipments).toHaveLength(2);
    const kelancare = order.shipments!.find((shipment) => shipment.supplier === "kelancare-supply")!;
    const nile = order.shipments!.find((shipment) => shipment.supplier === "nile-supply")!;
    expect(kelancare.deliveryFee).toBe(1500);
    expect(kelancare.feeSource).toBe("supplier");
    // A seller that sets no fee charges none: the district's fee is the order's own charge now,
    // so folding it into this shipment would have charged it twice.
    expect(nile.feeSource).toBe("none");
    expect(nile.deliveryFee).toBe(0);
    expect(zoneFee).toBeGreaterThan(0);
    // What the buyer adds up on the screen: the products, the sellers' delivery fees, and the
    // district's fee on its own line. The district's fee is not inside the delivery line, so the
    // order total is the three of them and nothing twice.
    const products = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const sellersFee = 1500; // the one seller that charges a delivery fee
    expect(order.districtFee).toBeGreaterThan(0);
    expect(order.deliveryFee).toBe(sellersFee);
    expect(products + (order.deliveryFee ?? 0) + (order.districtFee ?? 0)).toBe(
      products + sellersFee + (order.districtFee ?? 0),
    );
    // The arithmetic this replaced counted the district's fee twice; the assertion above is the
    // buyer's sum, and this one names the doubling so it cannot come back unnoticed.
    expect(order.deliveryFee ?? 0).not.toBe(sellersFee + (order.districtFee ?? 0));
  });

  it("freezes each shipment's prices and supplier on the order", () => {
    const base = migrate(seed()).shop;
    const order = checkout(base, "2026-12-20T10:00:00.000Z").orders[0];
    const items = order.shipments!.flatMap((shipment) => shipment.items);
    expect(items.length).toBe(base.cart.length);
    for (const item of items) {
      expect(item.offerId.endsWith(`@${item.supplier}`)).toBe(true);
      expect(item.price).toBeGreaterThan(0);
      expect(item.sku).toContain(item.productId);
    }
  });
});

describe("Multi-supplier cart setting", () => {
  const addToCart = (shop: ReturnType<typeof migrate>["shop"], id: string, offerId: string) =>
    apply(shop, { type: "quantity", id, value: 1, offerId } as never);

  it("refuses a second supplier in the cart when the setting is off", () => {
    const base = migrate(seed()).shop;
    const single = {
      ...base,
      settings: { ...base.settings, multiSupplierCart: false },
      cart: [{ id: "D101", quantity: 1, offerId: "D101@kelancare-supply" }],
    };
    expect(() => addToCart(single, "D102", "D102@nile-supply")).toThrow(
      /one supplier/,
    );
    // The line that was already there is untouched.
    expect(single.cart).toHaveLength(1);
  });

  it("allows a mixed cart and splits it into per-supplier shipments when on", () => {
    const base = migrate(seed()).shop;
    const mixed = {
      ...base,
      settings: { ...base.settings, multiSupplierCart: true },
      cart: [{ id: "D101", quantity: 1, offerId: "D101@kelancare-supply" }],
    };
    const added = addToCart(mixed, "D102", "D102@nile-supply");
    expect(added.cart).toHaveLength(2);
    const order = apply(added, {
      type: "checkout",
      date: "2026-12-20T10:00:00.000Z",
      delivery: {
        recipient: "Nour",
        phone: "+201000000000",
        city: "Cairo",
        district: added.zones[0].name,
        address: "12 Nile Street",
        notes: "",
      },
    } as never).orders[0];
    expect(order.shipments).toHaveLength(2);
    // The cart's total is the order's total.
    // The same zone quote the checkout screen passes in.
    const zone = quote(added.zones, "Egypt", "Cairo", added.zones[0].name).fee!;
    const quoted = cartDeliveryFee(
      added.cart,
      added.products,
      added.suppliers!,
      zone,
      added.bundles ?? [],
    );
    // The order's delivery line is the sellers' fees; the district's fee is its own amount, so
    // the two together are what the checkout quoted.
    expect((order.deliveryFee ?? 0) + (order.districtFee ?? 0)).toBe(quoted.fee);
    expect(order.districtFee).toBe(zone);
  });
});

describe("Cart lines and shipments", () => {
  it("keeps one line per offer when the same product comes from two suppliers", () => {
    const base = migrate(seed()).shop;
    const template = base.products.find(
      (candidate) =>
        (candidate.offers ?? []).length > 0 &&
        candidate.status === "Published" &&
        candidate.stock > 1,
    )!;
    // The same product sold by two suppliers: two offers under one master product.
    const first = template.offers![0];
    const second = {
      ...first,
      id: `${template.id}@delta-dental`,
      supplier: "delta-dental" as const,
      price: first.price + 100,
    };
    const product = { ...template, offers: [first, second] };
    const shop = {
      ...base,
      products: base.products.map((candidate) =>
        candidate.id === product.id ? product : candidate,
      ),
      cart: [],
    };
    const one = apply(shop, {
      type: "quantity",
      id: product.id,
      value: 1,
      offerId: first.id,
    } as never);
    const two = apply(one, {
      type: "quantity",
      id: product.id,
      value: 1,
      offerId: second.id,
    } as never);
    expect(two.cart).toHaveLength(2);
    expect(two.cart.map((line) => line.offerId).sort()).toEqual(
      [first.id, second.id].sort(),
    );
  });

  it("advances one shipment at a time and keeps the order at the least advanced", () => {
    const base = migrate(seed()).shop;
    const shop = {
      ...base,
      cart: [
        { id: "D101", quantity: 1, offerId: "D101@kelancare-supply" },
        { id: "D102", quantity: 1, offerId: "D102@nile-supply" },
      ],
    };
    const placed = apply(shop, {
      type: "checkout",
      date: "2026-12-20T10:00:00.000Z",
      delivery: {
        recipient: "Nour",
        phone: "+201000000000",
        city: "Cairo",
        district: shop.zones[0].name,
        address: "12 Nile Street",
        notes: "",
      },
    } as never);
    const moved = apply(placed, {
      type: "advanceShipment",
      role: "admin",
      supplier: "nile-supply",
      id: placed.orders[0].id,
      stage: "Processing",
      date: "2026-12-21T10:00:00.000Z",
    } as never);
    const shipments = moved.orders[0].shipments!;
    expect(shipments.find((s) => s.supplier === "nile-supply")!.stage).toBe("Shipped");
    expect(shipments.find((s) => s.supplier === "kelancare-supply")!.stage).toBe("Processing");
    // The order is only as advanced as its least advanced shipment.
    expect(moved.orders[0].stage).toBe("Processing");
  });

  it("stamps a new listing with the date it was added", () => {
    const created = apply(seed(), {
      type: "save",
      role: "supplier",
      data: {
        name: "New mask",
        stock: 2,
        price: 12099,
        brand: "Sample",
        category: "Disposables",
        image: "data:image/webp;base64,ZmFrZQ==",
      },
    } as never);
    expect(created.products[0].addedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
