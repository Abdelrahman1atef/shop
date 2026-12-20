import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { CartDataSource } from "../data_source/cart_data_source";
import type { CartLines } from "../model/responses/cart_lines";
import type { CartRepository } from "./cart_repository";

export class CartRepositoryImpl implements CartRepository {
  constructor(private readonly source: CartDataSource) {}

  lines(): MaybeAsyncResult<CartLines> {
    try {
      return ok(this.source.lines());
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
