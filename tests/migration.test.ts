// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { shopSchema } from "@shop/shared/domain/shop";
import { supplierIds } from "@shop/shared/domain/suppliers";

const baseline = () => migrate(seed()).shop;

describe("MIGRATE the marketplace data model", () => {
  it("MIGRATE gives every product supplier-owned offers and leaves the admin none", () => {
    const shop = baseline();
    expect(shop.products.length).toBeGreaterThan(0);
    for (const product of shop.products) {
      expect(product.offers?.length).toBeGreaterThan(0);
      for (const offer of product.offers ?? []) {
        expect(supplierIds).toContain(offer.supplier);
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
    offers: {
      "2-0": { price: 76000, stock: 12, sku: "RF25-NS" },
      "2-1": { price: 77000, stock: 8, sku: "RF25-CD" },
    },
  };

  it("MIGRATE imports preview offers under the matching master product", () => {
    const shop = migrate(seed(), preview).shop;
    const files = shop.products.find((product) => product.id === "D106")!;
    expect(files.offers?.map((offer) => offer.supplier)).toEqual(
      expect.arrayContaining(["nile-supply", "cairo-dental"]),
    );
    expect(files.offers?.find((offer) => offer.supplier === "cairo-dental")?.price).toBe(77000);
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
