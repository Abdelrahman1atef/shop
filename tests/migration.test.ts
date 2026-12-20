// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { shopSchema } from "@shop/shared/domain/shop";
import { apply } from "@shop/shared/data/shop_commands";


const baseline = () => migrate(seed()).shop;

describe("MIGRATE the marketplace data model", () => {
  it("MIGRATE gives every product supplier-owned offers and leaves the admin none", () => {
    const shop = baseline();
    expect(shop.products.length).toBeGreaterThan(0);
    for (const product of shop.products) {
      expect(product.offers?.length).toBeGreaterThan(0);
      for (const offer of product.offers ?? []) {
        // A supplier id is valid when the shop registers it, however many suppliers it has.
        expect(shop.suppliers?.map((supplier) => supplier.id)).toContain(offer.supplier);
        expect(offer.productId).toBe(product.id);
      }
    }
    // Zero admin-owned commercial listings: no offer can belong to the admin.
    expect(
      shop.products.flatMap((product) => product.offers ?? []),
    ).not.toContainEqual(expect.objectContaining({ supplier: "admin" }));
  });

  it("MIGRATE maps today's admin listings to Kelancare Supply and supplier listings to Nile Supply", () => {
    const before = seed();
    const shop = migrate(before).shop;
    for (const product of before.products) {
      const migrated = shop.products.find((candidate) => candidate.id === product.id)!;
      const expected = product.owner === "admin" ? "kelancare-supply" : "nile-supply";
      expect(migrated.offers?.map((offer) => offer.supplier)).toContain(expected);
      // The frozen commercial numbers survive the move.
      const primary = migrated.offers!.find((offer) => offer.supplier === expected)!;
      expect(primary.price).toBe(product.price);
      expect(primary.stock).toBe(product.stock);
    }
  });

  it("MIGRATE is repeatable and never duplicates products, offers or orders", () => {
    const once = migrate(seed());
    const twice = migrate(once.shop);
    expect(JSON.stringify(twice.shop)).toBe(JSON.stringify(once.shop));
    expect(twice.report.products).toBe(once.report.products);
    expect(twice.report.offers).toBe(once.report.offers);
    expect(twice.shop.orders.length).toBe(once.shop.orders.length);
    const ids = twice.shop.orders.map((order) => order.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("MIGRATE does not write to the snapshot it is given", () => {
    const before = JSON.stringify(seed());
    migrate(seed());
    expect(JSON.stringify(seed())).toBe(before);
  });

  it("MIGRATE produces a snapshot the shop schema accepts", () => {
    expect(shopSchema.safeParse(baseline()).success).toBe(true);
  });
});

describe("MIGRATE shipments and fees", () => {
  it("MIGRATE splits one order into a shipment per supplier", () => {
    const shop = baseline();
    const order = shop.orders.find((candidate) =>
      (candidate.shipments ?? []).length > 1,
    );
    expect(order).toBeTruthy();
    const suppliers = (order!.shipments ?? []).map((shipment) => shipment.supplier);
    expect(new Set(suppliers).size).toBe(suppliers.length);
    // Every line lands in the shipment of the supplier that owns it.
    for (const shipment of order!.shipments ?? []) {
      for (const item of shipment.items) expect(item.supplier).toBe(shipment.supplier);
    }
  });

  it("MIGRATE charges the supplier fee when it has one and the zone fee otherwise, never both", () => {
    const base = seed();
    const zoneFee = base.zones[0].fee;
    const withFee = {
      ...base,
      suppliers: (base.suppliers ?? []).map((supplier) =>
        supplier.id === "kelancare-supply"
          ? { ...supplier, fee: 1234 }
          : { ...supplier, fee: undefined },
      ),
    };
    const shop = migrate(withFee).shop;
    for (const order of shop.orders) {
      for (const shipment of order.shipments ?? []) {
        if (shipment.supplier === "kelancare-supply") {
          expect(shipment.deliveryFee).toBe(1234);
          expect(shipment.feeSource).toBe("supplier");
        } else {
          expect(shipment.deliveryFee).toBe(zoneFee);
          expect(shipment.feeSource).toBe("zone");
        }
      }
      const sum = (order.shipments ?? []).reduce(
        (total, shipment) => total + shipment.deliveryFee,
        0,
      );
      expect(order.deliveryFee).toBe(sum);
    }
  });

  it("MIGRATE keeps the prices and ownership recorded on an order", () => {
    const before = seed();
    const shop = migrate(before).shop;
    for (const order of shop.orders) {
      const source = before.orders.find((candidate) => candidate.id === order.id);
      if (!source) continue;
      const items = (order.shipments ?? []).flatMap((shipment) => shipment.items);
      expect(items.length).toBe(source.items.length);
      for (const [index, item] of items.entries()) {
        expect(item.price).toBe(source.items[index].price);
        expect(item.quantity).toBe(source.items[index].quantity);
        expect(item.productId).toBe(source.items[index].id);
      }
    }
  });

  it("MIGRATE leaves a frozen order alone when the catalogue price changes later", () => {
    const shop = baseline();
    const order = shop.orders[0];
    const frozen = (order.shipments ?? [])[0].items[0].price;
    const changed = {
      ...shop,
      products: shop.products.map((product) => ({ ...product, price: 999999 })),
    };
    const again = migrate(changed).shop;
    expect((again.orders.find((o) => o.id === order.id)!.shipments ?? [])[0].items[0].price).toBe(
      frozen,
    );
  });
});

describe("MIGRATE the marketplace preview", () => {
  // A preview order that already arrived, which is the case a fixed delivery date broke.
  const deliveredPreview = {
    orders: [
      {
        id: "K-9002",
        deliveries: [
          {
            seller: 1,
            fee: 2000,
            stage: "Delivered" as const,
            lines: [
              {
                choice: { product: 2, value: 0, format: 0, pack: false },
                price: 78000,
                quantity: 2,
              },
            ],
          },
        ],
      },
    ],
    offers: {},
  };
  const preview = {
    orders: [
      {
        id: "K-9001",
        deliveries: [
          {
            seller: 1,
            fee: 2000,
            stage: "Shipped" as const,
            lines: [{ choice: { product: 2, value: 0, format: 0, pack: false }, price: 78000, quantity: 2 }],
          },
        ],
      },
    ],
    // The preview keys an offer by product-seller-value-format-pack.
    offers: {
      "2-0-0-0-0": { price: 76000, stock: 12, sku: "NS-RF25-2-0-0-0-0" },
      "2-1-0-0-0": { price: 77000, stock: 8, sku: "CD-RF25-2-1-0-0-0" },
      "2-2-0-0-0": { price: 78000, stock: 6, sku: "DD-RF25-2-2-0-0-0" },
      // A second preview listing for the 3M composite, which already maps to D101.
      "5-0-0-0-0": { price: 90000, stock: 4, sku: "NS-UC4-5-0-0-0-0" },
    },
  };

  it("MIGRATE imports preview offers under the matching master product", () => {
    const shop = migrate(seed(), preview).shop;
    const files = shop.products.find((product) => product.id === "D106")!;
    expect(files.offers?.map((offer) => offer.supplier)).toEqual(
      expect.arrayContaining(["nile-supply", "cairo-dental"]),
    );
    const cairo = files.offers?.find((offer) => offer.supplier === "cairo-dental")!;
    expect(cairo.price).toBe(77000);
    // The configuration the preview key encodes is kept, not discarded.
    expect(cairo.options).toEqual({ "Tip size": "20", Format: "Set of 5" });
    expect(cairo.sku).toBe("CD-RF25-2-1-0-0-0");
  });

  it("MIGRATE reaches every supplier the preview sells through", () => {
    const shop = migrate(seed(), preview).shop;
    const owners = new Set(
      shop.products.flatMap((product) => product.offers ?? []).map((offer) => offer.supplier),
    );
    expect(owners.has("kelancare-supply")).toBe(true);
    expect(owners.has("nile-supply")).toBe(true);
    expect(owners.has("cairo-dental")).toBe(true);
    expect(owners.has("delta-dental")).toBe(true);
  });

  it("MIGRATE flags a preview offer it cannot place instead of inventing a mapping", () => {
    const { shop, report } = migrate(seed(), {
      offers: { "9-9-0-0-0": { price: 1000, stock: 1, sku: "X" } },
    }).shop === undefined ? { shop: null as never, report: null as never } : migrate(seed(), {
      offers: { "9-9-0-0-0": { price: 1000, stock: 1, sku: "X" } },
    });
    expect(report.conflicts.some((conflict) => conflict.kind === "unknown-product")).toBe(true);
    expect(shop.products.flatMap((product) => product.offers ?? []).some((offer) => offer.sku === "X")).toBe(false);
  });

  it("MIGRATE imports a preview order once, with its own shipment and fee", () => {
    const once = migrate(seed(), preview);
    const twice = migrate(once.shop, preview);
    const imported = twice.shop.orders.filter((order) => order.id === "K-9001");
    expect(imported.length).toBe(1);
    expect(imported[0].shipments?.[0].supplier).toBe("cairo-dental");
    expect(imported[0].shipments?.[0].deliveryFee).toBe(2000);
    expect(imported[0].shipments?.[0].items[0].price).toBe(78000);
    expect(twice.shop.orders.length).toBe(once.shop.orders.length);
  });

  it("MIGRATE marks an imported fee as imported, not as a supplier or zone fee", () => {
    const shop = migrate(seed(), preview).shop;
    const shipment = shop.orders.find((order) => order.id === "K-9001")!.shipments![0];
    // The amount the preview charged is frozen as it was charged. Cairo Dental sets no fee and
    // the zone fee is a different number, so neither label would be true.
    expect(shipment.supplier).toBe("cairo-dental");
    expect(
      shop.suppliers!.find((supplier) => supplier.id === "cairo-dental")!.fee,
    ).toBeUndefined();
    expect(shop.zones[0].fee).not.toBe(2000);
    expect(shipment.deliveryFee).toBe(2000);
    expect(shipment.feeSource).toBe("imported");
  });

  it("MIGRATE opens an imported delivered order's return window at import", () => {
    const shop = migrate(seed(), deliveredPreview).shop;
    const order = shop.orders.find((candidate) => candidate.id === "K-9002")!;
    const shipment = order.shipments![0];
    expect(shipment.stage).toBe("Delivered");
    // Delivered at import, so the window is open now rather than closed on a fixed date.
    expect(Date.now() - Date.parse(shipment.deliveredAt!)).toBeLessThan(60_000);
    const returned = apply(shop, {
      type: "return",
      role: "admin",
      supplier: shipment.supplier,
      orderId: order.id,
      offerId: shipment.items[0].offerId,
      quantity: 1,
      reason: "Wrong size",
      date: new Date().toISOString(),
    } as never);
    expect(
      returned.orders.find((candidate) => candidate.id === order.id)!.shipments![0]
        .returns,
    ).toHaveLength(1);
  });

  it("MIGRATE dates the import from the clock it is given, so the same input repeats", () => {
    const clock = () => "2026-12-20T09:00:00.000Z";
    const once = migrate(seed(), deliveredPreview, clock);
    const twice = migrate(seed(), deliveredPreview, clock);
    const shipment = once.shop.orders.find((order) => order.id === "K-9002")!
      .shipments![0];
    expect(shipment.deliveredAt).toBe("2026-12-20T09:00:00.000Z");
    expect(JSON.stringify(twice.shop)).toBe(JSON.stringify(once.shop));
  });

  it("MIGRATE flags a duplicate preview mapping instead of overwriting the product", () => {
    const { shop, report } = migrate(seed(), preview);
    expect(report.conflicts.some((conflict) => conflict.kind === "duplicate-mapping")).toBe(true);
    const composite = shop.products.find((product) => product.id === "D101")!;
    // The duplicate listing is not added to the active catalogue: the product keeps the one
    // offer it already had, and nothing from the second preview mapping appears.
    expect(composite.offers?.length).toBe(1);
    expect(composite.offers?.some((offer) => offer.supplier === "nile-supply")).toBe(false);
  });
});

describe("MIGRATE mapping table", () => {
  it("MIGRATE names the same configuration axes the preview catalogue uses", async () => {
    const preview = await import(
      "@shop/shared/features/market-preview/data/model/responses/market_preview"
    );
    const { previewConfiguration } = await import(
      "@shop/shared/data/migration/mappings"
    );
    for (const [index, axes] of Object.entries(previewConfiguration)) {
      const entry = preview.catalog[Number(index)];
      expect(entry.option).toBe(axes.option);
      expect(entry.values).toEqual(axes.values);
      expect(entry.formats).toEqual(axes.formats);
      expect(entry.pack).toBe(axes.packSize);
    }
    expect(Object.keys(previewConfiguration).length).toBe(preview.catalog.length);
  });

  it("MIGRATE reads the preview's own offer keys", async () => {
    const preview = await import(
      "@shop/shared/features/market-preview/data/model/responses/market_preview"
    );
    const sample = preview.samplePreview();
    for (const key of Object.keys(sample.offers)) {
      expect(key.split("-").length).toBe(5);
    }
  });
});
