import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import { resolveCartLines } from "../../../../../shared/domain/cart";
import type { CartDataSource } from "../cart_data_source";
import type { CartLines } from "../../model/responses/cart_lines";

export class CartLocalDataSource implements CartDataSource {
  constructor(private readonly shop: ShopRepository) {}

  lines(): CartLines {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    const lines = resolveCartLines(result.value);
    return {
      lines,
      quantity: lines.reduce((sum, line) => sum + line.quantity, 0),
    };
  }
}
