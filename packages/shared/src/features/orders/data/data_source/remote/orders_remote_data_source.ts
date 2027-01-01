import { orderListSchema, orderSchema } from "@shop/contract/orders";
import { createApiConsumer } from "@shop/core/http/client";
import type { ApiConsumer } from "@shop/core/http/api_consumer";
import type { Order } from "../../../../../domain/shop";
import type { OrdersDataSource, OrdersPage } from "../orders_data_source";
import type { OrderList } from "../../model/responses/orders";
import { orderFromApi } from "./order_mapping";

/**
 * The buyer's orders, from the API.
 *
 * The confirmation screen and the order history are views of the order the shop actually holds,
 * read through the same session that placed it - so a refresh, a back button or a link all land
 * on the same state, and a buyer who closed the tab has not lost the number they need.
 */
export class OrdersRemoteDataSource implements OrdersDataSource {
  private readonly api: ApiConsumer;

  constructor(api?: ApiConsumer) {
    this.api = api ?? createApiConsumer();
  }

  async list(page: OrdersPage = {}): Promise<OrderList> {
    const query = new URLSearchParams();
    const limit = page.limit ?? 24;
    query.set("perPage", String(limit));
    if (page.offset) query.set("page", String(Math.floor(page.offset / limit) + 1));
    const answer = await this.api.get(`/orders?${query.toString()}`, orderListSchema);
    if (answer.isErr()) throw new Error(answer.error.message);
    return {
      orders: answer.value.orders.map(orderFromApi),
      total: answer.value.total,
    };
  }

  /** One order, or nothing: the API answers an order that is not this buyer's as not found. */
  async order(id: string): Promise<Order | undefined> {
    const answer = await this.api.get(
      `/orders/${encodeURIComponent(id)}`,
      orderSchema,
    );
    if (answer.isErr()) return undefined;
    return orderFromApi(answer.value);
  }
}
