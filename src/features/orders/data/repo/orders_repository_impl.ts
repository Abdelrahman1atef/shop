import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { Order } from "../../../../shared/domain/shop";
import type { OrdersDataSource } from "../data_source/orders_data_source";
import type { OrderList } from "../model/responses/orders";
import type { OrdersRepository } from "./orders_repository";

export class OrdersRepositoryImpl implements OrdersRepository {
  constructor(private readonly source: OrdersDataSource) {}

  list(): MaybeAsyncResult<OrderList> {
    try {
      return ok(this.source.list());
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
