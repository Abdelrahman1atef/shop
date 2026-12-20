import type { CartLine } from "../../../../../shared/domain/cart";

export type CartLines = {
  lines: CartLine[];
  quantity: number;
};
