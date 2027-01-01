import { err, ok, type MaybeAsyncResult } from "@shop/core/result/result";
import { toFailure } from "@shop/core/result/error_handler";
import type { Order } from "../../../../domain/shop";
import type { OrdersDataSource } from "../data_source/orders_data_source";
import type { OrderList } from "../model/responses/orders";
import type { OrdersRepository } from "./orders_repository";
import type { OrdersPage } from "../data_source/orders_data_source";

/** The demo store answers now and the API answers later; both settle into one answer. */
function settle<T>(read: () => T | Promise<T>): MaybeAsyncResult<T> {
  try {
    const answer = read();
    return answer instanceof Promise
      ? answer.then(
          (value) => ok(value),
          (error: unknown) => err(toFailure(error)),
        )
      : ok(answer);
  } catch (error) {
    return err(toFailure(error));
  }
}

export class OrdersRepositoryImpl implements OrdersRepository {
  constructor(private readonly source: OrdersDataSource) {}

  list(page?: OrdersPage): MaybeAsyncResult<OrderList> {
    return settle(() => this.source.list(page));
  }

  order(id: string): MaybeAsyncResult<Order | undefined> {
    return settle(() => this.source.order(id));
  }
}
