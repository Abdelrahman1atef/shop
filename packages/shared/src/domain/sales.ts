import { type Shop, type Order, type Role, total, stages } from "./shop";
import { aggregateStage } from "./shipments";
import { supplierForOwner } from "../data/migration/mappings";
import type { SupplierId } from "./suppliers";

type Filters = { start?: string; end?: string; stage?: Order["stage"] | "All" };
type SaleItem = Order["items"][number];
type ProductSales = { item: SaleItem; units: number; value: number };

// Orders are the source of all amounts. The catalog supplies ownership only
// for older demo orders that predate owner snapshots.
export function salesReport(shop: Shop, role: Role, filters: Filters = {}) {
  const owners = new Map(shop.products.map((p) => [p.id, p.owner]));
  const products = new Map<string, ProductSales>();
  const dates = new Map<string, number>();
  const amounts = { Processing: 0, Shipped: 0, Delivered: 0 };
  const orders: Order[] = [];
  let units = 0;
  for (const order of shop.orders) {
    // A cancelled order never went out and its stock went back, so it is not a sale.
    if (order.cancelledAt) continue;
    const day = order.date.slice(0, 10);
    if (
      (filters.start && day < filters.start) ||
      (filters.end && day > filters.end)
    )
      continue;
    if (
      filters.stage &&
      filters.stage !== "All" &&
      order.stage !== filters.stage
    )
      continue;
    const items = order.items.filter(
      (item) =>
        role === "admin" || (item.owner ?? owners.get(item.id)) === role,
    );
    if (!items.length) continue;
    orders.push(
      role === "admin"
        ? { ...order, items }
        : {
            id: order.id,
            date: order.date,
            stage: order.stage,
            cases: order.cases ?? [],
            items,
          },
    );
    const value = total(items);
    amounts[order.stage] += value;
    dates.set(day, (dates.get(day) ?? 0) + value);
    for (const item of items) {
      const entry = products.get(item.id) ?? { item, units: 0, value: 0 };
      const count = item.quantity * (item.packSize ?? 1);
      units += count;
      entry.value += item.price * item.quantity;
      entry.units += count;
      products.set(item.id, entry);
    }
  }
  const gross = stages.reduce((sum, s) => sum + amounts[s], 0);
  // The district fee is collected from the buyer for the delivery area, so it is not a seller's
  // money. The admin's revenue view counts it as its own amount beside the product value, and a
  // seller's report leaves it out: product value is what that seller sold.
  const districtFees =
    role === "admin"
      ? orders.reduce((sum, order) => sum + (order.districtFee ?? 0), 0)
      : 0;
  return {
    orders,
    units,
    gross,
    districtFees,
    amounts,
    products: [...products.values()].sort((a, b) => b.value - a.value),
    dates: [...dates].sort(([a], [b]) => a.localeCompare(b)),
  };
}

/**
 * Supplier-scoped accounting: only the lines that belong to this supplier, taken from the
 * shipment items frozen on the order, with the legacy item owner as the fallback for orders
 * that predate shipments. Amounts are never recalculated from today's catalogue.
 */
export function supplierReport(shop: Shop, supplier: SupplierId, filters: Filters = {}) {
  const owner = new Map(shop.products.map((product) => [product.id, product.owner]));
  const products = new Map<string, ProductSales>();
  const dates = new Map<string, number>();
  const amounts = { Processing: 0, Shipped: 0, Delivered: 0 };
  const orders: Order[] = [];
  let units = 0;
  let fees = 0;
  let returns = 0;
  let returnedUnits = 0;
  for (const order of shop.orders) {
    // A cancelled order never shipped, so it carries nothing this supplier can be paid for.
    if (order.cancelledAt) continue;
    const day = order.date.slice(0, 10);
    if (
      (filters.start && day < filters.start) ||
      (filters.end && day > filters.end)
    )
      continue;
    const allShipments = order.shipments ?? [];
    const shipments = allShipments.filter(
      (shipment) => shipment.supplier === supplier,
    );
    // The item-owner fallback is for records from before shipments existed. Once an order has
    // shipments, a supplier with none of them has nothing in that order, even if the order
    // carries another supplier's lines.
    const items: SaleItem[] = allShipments.length
      ? shipments.flatMap((shipment) =>
          shipment.items.map((item) => ({
            id: item.productId,
            name: item.name,
            ar: item.ar,
            image: item.image,
            price: item.price,
            quantity: item.quantity,
            packSize: item.packSize,
            options: item.options,
            owner: "supplier" as const,
          })),
        )
      : order.items.filter(
          (item) =>
            supplierForOwner[item.owner ?? owner.get(item.id) ?? "supplier"] ===
            supplier,
        );
    if (!items.length) continue;
    const stage = shipments.length
      ? aggregateStage(shipments)
      : order.stage;
    if (filters.stage && filters.stage !== "All" && stage !== filters.stage)
      continue;
    // A supplier's copy of the order carries only its own shipment: no other supplier's lines,
    // prices or statuses, and no buyer delivery details beyond what it ships to.
    orders.push({
      ...order,
      stage,
      items,
      shipments: shipments.length ? shipments : undefined,
    });
    const value = total(items);
    amounts[stage] += value;
    dates.set(day, (dates.get(day) ?? 0) + value);
    fees += shipments.reduce((sum, shipment) => sum + shipment.deliveryFee, 0);
    for (const shipment of shipments) {
      for (const entry of shipment.returns) {
        if (entry.status === "Rejected") continue;
        returns += 1;
        returnedUnits += entry.quantity;
      }
    }
    for (const item of items) {
      const entry = products.get(item.id) ?? { item, units: 0, value: 0 };
      const count = item.quantity * (item.packSize ?? 1);
      units += count;
      entry.value += item.price * item.quantity;
      entry.units += count;
      products.set(item.id, entry);
    }
  }
  const gross = stages.reduce((sum, s) => sum + amounts[s], 0);
  return {
    supplier,
    // The district fee is collected for the delivery area, never for a seller, so a seller's
    // report has none to show. It is here so both reports are one shape for the screens.
    districtFees: 0,
    orders,
    units,
    gross,
    fees,
    returns,
    returnedUnits,
    amounts,
    products: [...products.values()].sort((a, b) => b.value - a.value),
    dates: [...dates].sort(([a], [b]) => a.localeCompare(b)),
  };
}
