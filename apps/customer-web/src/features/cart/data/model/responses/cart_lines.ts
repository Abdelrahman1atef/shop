import type { CartLine } from "@shop/shared/domain/cart";

export type CartLines = {
  lines: CartLine[];
  quantity: number;
};
