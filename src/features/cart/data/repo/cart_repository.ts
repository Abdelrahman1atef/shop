import type { MaybeAsyncResult } from "../../../../core/result/result";
import type { CartLines } from "../model/responses/cart_lines";

export interface CartRepository {
  lines(): MaybeAsyncResult<CartLines>;
}
