import type { MaybeAsyncResult } from "../../../../core/result/result";
import type { ProductDetails } from "../model/responses/product_details";

export interface ProductDetailsRepository {
  load(id: string, relatedLimit: number): MaybeAsyncResult<ProductDetails>;
}
