import type { ShopRepository } from "../../../../../data/repo/shop_repository";
import type { OrdersDataSource, OrdersPage } from "../orders_data_source";
import type { OrderList } from "../../model/responses/orders";
import { ownsOrder } from "../../../../../domain/ownership";

export class OrdersLocalDataSource implements OrdersDataSource {
  constructor(private readonly shop: ShopRepository) {}

  private snapshot() {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    return result.value;
  }

  list({
    limit,
    offset = 0,
    history,
    stage,
    search,
    supplier,
    customer,
  }: OrdersPage = {}): OrderList {
    const orders = this.snapshot().orders;
    // A supplier's board holds the orders that carry its lines, the same scope the accounting
    // report uses, so mounting this screen in the supplier app cannot show the whole store.
    const scoped = supplier
      ? orders.filter((order) => {
          const shipments = order.shipments ?? [];
          // The same rule the accounting report uses: an order with shipments belongs to the
          // suppliers that ship it, and only a record with no shipments falls back to item
          // ownership.
          return shipments.length
            ? shipments.some((shipment) => shipment.supplier === supplier)
            : order.items.some((item) => item.owner === "supplier");
        })
      : orders;
    // A signed-in customer sees the orders their own number owns, and nobody else's; the
    // ownership rule is the same one the commands enforce.
    const mine = customer
      ? scoped.filter((order) => ownsOrder(order, { phone: customer }))
      : scoped;
    const query = (search ?? "").trim().replace(/^#/, "").toLowerCase();
    const visible = mine
      .filter((order) => {
        // A cancelled order is not in progress and was never delivered, so it has its own tab.
        const cancelled = Boolean(order.cancelledAt);
        if (history === "Cancelled") return cancelled;
        if (cancelled) return history === "All" || !history;
        if (history === "Delivered") return order.stage === "Delivered";
        if (history && history !== "All") return order.stage !== "Delivered";
        return true;
      })
      .filter((order) =>
        !stage ||
        stage === "All" ||
        (stage === "Cancelled"
          ? Boolean(order.cancelledAt)
          : order.stage === stage),
      )
      .filter(
        (order) =>
          !query ||
          [
            order.id,
            order.delivery?.recipient,
            order.delivery?.phone,
            ...order.items.flatMap((item) => [item.id, item.name, item.ar]),
          ]
            .join(" ")
            .toLowerCase()
            .includes(query),
      );
    // The total is the whole filtered set, so the pager counts pages the reader has not asked for.
    return {
      orders: limit ? visible.slice(offset, offset + limit) : visible,
      total: visible.length,
    };
  }

  order(id: string) {
    return this.snapshot().orders.find((order) => order.id === id);
  }
}
