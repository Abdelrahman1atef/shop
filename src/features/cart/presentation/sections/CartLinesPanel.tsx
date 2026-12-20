import { ShoppingBag } from "lucide-react";
import { useLocale } from "../../../../core/i18n";
import { CartLinesList } from "../../../../shared/presentation/widgets/cart/CartLinesList";
import type { CartLine } from "../../../../shared/domain/cart";
import { useCartRouter } from "../../router/cart_router";

export function CartLinesPanel({
  lines,
  editable = true,
}: {
  lines: CartLine[];
  editable?: boolean;
}) {
  const { t } = useLocale();
  const { openCollection } = useCartRouter();
  if (!lines.length)
    return (
      <section className="stack purchase-panel cart-empty">
        <ShoppingBag size={40} />
        <h1>{t("Your cart is empty.")}</h1>
        <button className="primary" onClick={() => openCollection("Shop all")}>
          {t("Continue shopping")}
        </button>
      </section>
    );
  return (
    <div className="purchase-panel stack">
      <CartLinesList lines={lines} editable={editable} />
    </div>
  );
}
