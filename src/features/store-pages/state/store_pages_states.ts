import type { Failure } from "../../../core/result/failure";
import type { StorePage } from "../data/model/responses/store_page";

export type StorePageState =
  | { status: "loading" }
  | { status: "success"; page?: StorePage }
  | { status: "error"; failure: Failure };
