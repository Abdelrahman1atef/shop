import { err, ok, type MaybeAsyncResult } from "@shop/core/result/result";
import { toFailure } from "@shop/core/result/error_handler";
import type { Order } from "../../../../domain/shop";
import type { OrdersDataSource } from "../data_source/orders_data_source";
import type { OrderList } from "../model/responses/orders";
import type { OrdersRepository } from "./orders_repository";
import type { OrdersPage } from "../data_source/orders_data_source";

export class OrdersRepositoryImpl implements OrdersRepository {
  constructor(private readonly source: OrdersDataSource) {}

  list(page?: OrdersPage): MaybeAsyncResult<OrderList> {
    try {
      return ok(this.source.list(page));
    } catch (error) {
      return err(toFailure(error));
    }
  }

  order(id: string): MaybeAsyncResult<Order | undefined> {
    try {
      return ok(this.source.order(id));
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
