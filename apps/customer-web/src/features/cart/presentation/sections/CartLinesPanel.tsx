import { CartLinesList } from "@shop/shared/presentation/widgets/cart/CartLinesList";
import type { CartLine } from "@shop/shared/domain/cart";

/** The cart's line list. The empty case belongs to the view, which knows why it is empty. */
export function CartLinesPanel({
  lines,
  editable = true,
}: {
  lines: CartLine[];
  editable?: boolean;
}) {
  return (
    <div className="purchase-panel stack">
      <CartLinesList lines={lines} editable={editable} />
    </div>
  );
}
