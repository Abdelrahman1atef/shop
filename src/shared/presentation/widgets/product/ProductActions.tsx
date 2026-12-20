import { ShoppingCart } from "lucide-react";
import { useLocale } from "../../../../core/i18n";
import { useShop } from "../../../state/use_shop";
import { useUiStore } from "../../../state/ui_store";
import type { Product } from "../../../domain/shop";
import {
  cartCount,
  defaults,
  lineKey,
  validOptions,
} from "../../../domain/options";

export function ProductActions({ product: p }: { product: Product }) {
  const { t } = useLocale();
  const { shop, send } = useShop();
  const openCart = useUiStore((state) => state.open);
  const count = cartCount(shop.cart, p.id);
  const single = shop.cart.find(
    (item) =>
      item.id === p.id &&
      !item.packSize &&
      lineKey(p.id, item.options ?? defaults(p)) === lineKey(p.id, defaults(p)),
  );
  const reviewCart =
    count >= p.stock ||
    shop.cart.some(
      (line) =>
        line.id === p.id &&
        ((line.options && !validOptions(p, line.options)) ||
          (line.packSize && p.pack?.size !== line.packSize)),
    );
  return (
    <button
      disabled={!p.stock}
      className="primary add"
      onClick={() => {
        if (reviewCart) {
          openCart("cart");
          return;
        }
        send(
          { type: "quantity", id: p.id, value: (single?.quantity ?? 0) + 1 },
          "Added to cart",
        );
      }}
    >
      <ShoppingCart size={17} />
      {t(!p.stock ? "Out of stock" : reviewCart ? "View cart" : "Add to cart")}
    </button>
  );
}
