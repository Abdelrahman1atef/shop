import { err, type MaybeAsyncResult } from "@shop/core/result/result";
import { toFailure } from "@shop/core/result/error_handler";
import type { Delivery } from "@shop/shared/domain/shop";
import type { CheckoutDataSource } from "../data_source/checkout_data_source";
import type { DeliveryQuote } from "../model/responses/delivery_quote";
import type { PlacedOrder } from "../model/responses/placed_order";
import type { OrderRequest } from "../model/requests/order_request";
import type { CheckoutRepository } from "./checkout_repository";

function settle<T>(read: () => MaybeAsyncResult<T>): MaybeAsyncResult<T> {
  try {
    return read();
  } catch (error) {
    return err(toFailure(error));
  }
}

export class CheckoutRepositoryImpl implements CheckoutRepository {
  constructor(private readonly source: CheckoutDataSource) {}

  quote(delivery: Delivery): MaybeAsyncResult<DeliveryQuote> {
    return settle(() => this.source.quote(delivery));
  }

  place(request: OrderRequest, key: string): MaybeAsyncResult<PlacedOrder> {
    return settle(() => this.source.place(request, key));
  }
}
