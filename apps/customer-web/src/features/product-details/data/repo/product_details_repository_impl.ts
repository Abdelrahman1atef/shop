import { err, ok, type MaybeAsyncResult } from "@shop/core/result/result";
import { toFailure } from "@shop/core/result/error_handler";
import type { ProductDetailsDataSource } from "../data_source/product_details_data_source";
import type { ProductDetails } from "../model/responses/product_details";
import type { ProductDetailsRepository } from "./product_details_repository";

export class ProductDetailsRepositoryImpl implements ProductDetailsRepository {
  constructor(private readonly source: ProductDetailsDataSource) {}

  load(id: string, relatedLimit: number): MaybeAsyncResult<ProductDetails> {
    try {
      const answer = this.source.load(id, relatedLimit);
      // The API answers later than the screen mounts; the demo store answers on the spot.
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
}
