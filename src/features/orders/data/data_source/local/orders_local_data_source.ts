import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { OrdersDataSource } from "../orders_data_source";
import type { OrderList } from "../../model/responses/orders";

export class OrdersLocalDataSource implements OrdersDataSource {
  constructor(private readonly shop: ShopRepository) {}

  private snapshot() {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    return result.value;
  }

  list(): OrderList {
    const orders = this.snapshot().orders;
    return { orders, total: orders.length };
  }

  order(id: string) {
    return this.snapshot().orders.find((order) => order.id === id);
  }
}
