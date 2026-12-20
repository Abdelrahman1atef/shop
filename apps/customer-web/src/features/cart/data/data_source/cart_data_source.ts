import type { CartLines } from "../model/responses/cart_lines";

export interface CartDataSource {
  lines(): CartLines;
}
