import type { Failure } from "../../../core/result/failure";
import type { CartLine } from "../../../shared/domain/cart";

export type CartState =
  | { status: "loading" }
  | { status: "success"; lines: CartLine[]; quantity: number }
  | { status: "error"; failure: Failure };
