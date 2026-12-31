import { ShoppingCart } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../state/use_shop";
import { useUiStore } from "../../../state/ui_store";
import type { Product } from "../../../domain/shop";
import {
  cartCount,
  defaults,
  lineKey,
  validOptions,
} from "../../../domain/options";

/**
 * The add control for a listing with nothing left to choose.
 *
 * It sends the same `quantity` command the product page sends, so the line it writes is the line
 * the page would have written: the same product, the same default options, and - when the card
 * names the offer it is showing - the same seller. `quantity` is how many units the stepper
 * beside it is asking for, and the shelf it is counted against is the store's, not the card's.
 */
export function ProductActions({
  product: p,
  quantity = 1,
  offerId,
}: {
  product: Product;
  /** The units the control beside this button asks for. */
  quantity?: number;
  /** The offer the card shows, so the cart line names the seller the page would name. */
  offerId?: string;
}) {
  const { t } = useLocale();
  const { shop, send } = useShop();
  const openCart = useUiStore((state) => state.open);
  const count = cartCount(shop.cart, p.id);
  const single = shop.cart.find(
    (item) =>
      item.id === p.id &&
      !item.packSize &&
      (offerId === undefined || item.offerId === offerId) &&
      lineKey(p.id, item.options ?? defaults(p)) === lineKey(p.id, defaults(p)),
  );
  const reviewCart =
    count + quantity > p.stock ||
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
          {
            type: "quantity",
            id: p.id,
            offerId,
            value: (single?.quantity ?? 0) + quantity,
          },
          "Added to cart",
        );
      }}
    >
      <ShoppingCart size={17} />
      {t(!p.stock ? "Out of stock" : reviewCart ? "View cart" : "Add to cart")}
    </button>
  );
}
