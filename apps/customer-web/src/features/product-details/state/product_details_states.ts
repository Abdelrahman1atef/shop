import type { Failure } from "@shop/core/result/failure";
import type { ProductDetails } from "../data/model/responses/product_details";

export type ProductDetailsState =
  | { status: "loading" }
  | {
      status: "success";
      details: ProductDetails;
      refreshing?: boolean;
      refreshFailure?: Failure;
    }
  | { status: "error"; failure: Failure };
