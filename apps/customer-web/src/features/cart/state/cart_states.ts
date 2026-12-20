import type { Failure } from "@shop/core/result/failure";
import type { CartLine } from "@shop/shared/domain/cart";

export type CartState =
  | { status: "loading" }
  | { status: "success"; lines: CartLine[]; quantity: number }
  | { status: "error"; failure: Failure };
