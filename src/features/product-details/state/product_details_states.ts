import type { Failure } from "../../../core/result/failure";
import type { ProductDetails } from "../data/model/responses/product_details";

export type ProductDetailsState =
  | { status: "loading" }
  | { status: "success"; details: ProductDetails }
  | { status: "error"; failure: Failure };
