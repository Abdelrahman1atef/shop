// @vitest-environment node
import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { migrate } from "@shop/shared/data/migration/migrate";
import { ok } from "@shop/core/result/result";
import type { Shop } from "@shop/shared/domain/shop";
import { OrdersLocalDataSource } from "@shop/shared/features/orders/data/data_source/local/orders_local_data_source";
import { AccountingLocalDataSource } from "@shop/shared/features/accounting/data/data_source/local/accounting_local_data_source";
import { ProductsLocalDataSource } from "@shop/shared/features/products/data/data_source/local/products_local_data_source";

const shop = migrate(seed()).shop;
const repository = (state: Shop = shop) => ({ read: () => ok(state) }) as never;

describe("SCOPED-LISTS the supplier session and the packages filter", () => {
  it("SCOPED-LISTS pages orders through the data layer, filters first, total honest", () => {
    const source = new OrdersLocalDataSource(repository());
    const all = source.list();
    expect(all.orders).toHaveLength(all.total);
    const page = source.list({ limit: 2, offset: 2 });
    expect(page.orders).toHaveLength(2);
    expect(page.total).toBe(all.total);
    expect(page.orders[0].id).not.toBe(all.orders[0].id);

    // A stage narrows before paging, so the total is the narrowed set.
    const stage = source.list({ stage: "Delivered" });
    expect(stage.orders.every((order) => order.stage === "Delivered")).toBe(
      true,
    );
    expect(stage.total).toBe(stage.orders.length);
  });

  it("SCOPED-LISTS scopes orders and the report to the session supplier", () => {
    const supplier = "nile-supply";
    const orders = new OrdersLocalDataSource(repository());
    const scoped = orders.list({ supplier });
    expect(scoped.orders.length).toBeLessThan(orders.list().orders.length);
    // The count is the orders that ship from this supplier, computed here independently: an
    // order with shipments belongs to the suppliers that ship it, and only a record with no
    // shipments at all falls back to item ownership.
    const expected = shop.orders.filter((order) => {
      const shipments = order.shipments ?? [];
      return shipments.length
        ? shipments.some((shipment) => shipment.supplier === supplier)
        : order.items.some((item) => item.owner === "supplier");
    }).length;
    expect(scoped.orders).toHaveLength(expected);
    expect(scoped.total).toBe(expected);
    // An order that ships from other suppliers alone is not this supplier's.
    const otherOnly = shop.orders.filter((order) => {
      const shipments = order.shipments ?? [];
      return (
        shipments.length > 0 &&
        !shipments.some((shipment) => shipment.supplier === supplier)
      );
    });
    expect(otherOnly.length).toBeGreaterThan(0);
    expect(
      scoped.orders.some((order) =>
        otherOnly.some((other) => other.id === order.id),
      ),
    ).toBe(false);

    const report = new AccountingLocalDataSource(repository()).report({
      role: "supplier",
      supplier,
    });
    expect(report.orders.length).toBe(scoped.orders.length);
    // The supplier's report is its own lines, not the marketplace's gross.
    const admin = new AccountingLocalDataSource(repository()).report({
      role: "admin",
    });
    expect(admin.gross).toBeGreaterThan(report.gross);
  });

  it("SCOPED-LISTS filters packages and offers in the data layer before paging", () => {
    const source = new ProductsLocalDataSource(repository());
    const packages = source.list({
      role: "admin",
      owner: "all",
      status: "All",
      query: "",
      listing: "packages",
    });
    expect(packages.products.length).toBeGreaterThan(0);
    expect(packages.products.every((p) => !!p.pack)).toBe(true);
    expect(packages.total).toBe(packages.products.length);

    const offers = source.list({
      role: "admin",
      owner: "all",
      status: "All",
      query: "",
      listing: "offers",
    });
    expect(
      offers.products.every((p) => !!(p.original || p.pack?.original)),
    ).toBe(true);

    // A page of packages still reports the whole filtered total.
    const page = source.list({
      role: "admin",
      owner: "all",
      status: "All",
      query: "",
      listing: "packages",
      limit: 1,
    });
    expect(page.products).toHaveLength(1);
    expect(page.total).toBe(packages.total);
  });
});
