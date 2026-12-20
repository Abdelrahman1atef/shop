import { type Shop, type Order, type Role, total, stages } from "./shop";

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
        : { id: order.id, date: order.date, stage: order.stage, items },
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
  return {
    orders,
    units,
    gross,
    amounts,
    products: [...products.values()].sort((a, b) => b.value - a.value),
    dates: [...dates].sort(([a], [b]) => a.localeCompare(b)),
  };
}
