import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { Delivery } from "../../../../shared/domain/shop";
import type { CheckoutDataSource } from "../data_source/checkout_data_source";
import type { DeliveryQuote } from "../model/responses/delivery_quote";
import type { CheckoutRepository } from "./checkout_repository";

export class CheckoutRepositoryImpl implements CheckoutRepository {
  constructor(private readonly source: CheckoutDataSource) {}

  quote(delivery: Delivery): MaybeAsyncResult<DeliveryQuote> {
    try {
      return ok(this.source.quote(delivery));
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
