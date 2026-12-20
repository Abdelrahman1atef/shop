import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { ProductDetailsDataSource } from "../data_source/product_details_data_source";
import type { ProductDetails } from "../model/responses/product_details";
import type { ProductDetailsRepository } from "./product_details_repository";

export class ProductDetailsRepositoryImpl implements ProductDetailsRepository {
  constructor(private readonly source: ProductDetailsDataSource) {}

  load(id: string, relatedLimit: number): MaybeAsyncResult<ProductDetails> {
    try {
      return ok(this.source.load(id, relatedLimit));
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
