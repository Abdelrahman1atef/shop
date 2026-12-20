import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { OrdersDataSource } from "../orders_data_source";
import type { OrderList } from "../../model/responses/orders";
import { ordersEndpoints } from "./endpoints";

/** Network implementation of the orders contract; unused in this build. */
export class OrdersRemoteDataSource implements OrdersDataSource {
  constructor(private readonly api: ApiConsumer) {}

  list(): OrderList {
    void this.api.get(ordersEndpoints.list, z.unknown());
    throw new Error("Orders API is not configured in this build.");
  }

  order(id: string) {
    void this.api.get(ordersEndpoints.order(id), z.unknown());
    return undefined;
  }
}
