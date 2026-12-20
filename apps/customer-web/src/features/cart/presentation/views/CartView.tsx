import { ArrowRight, Banknote } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { CartTotals } from "@shop/shared/presentation/widgets/cart/CartTotals";
import { cartInvalid } from "@shop/shared/domain/cart";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { useCartScreen } from "../../state/use_cart_screen";
import { CartLinesPanel } from "../sections/CartLinesPanel";
import "../styles/checkout.css";

export function CartView() {
  const { t } = useLocale();
  const screen = useCartScreen();
  const { openCheckout, openScope } = useStorefrontNavigation();
  const lines = screen.status === "success" ? screen.lines : [];
  const invalid = cartInvalid(lines);
  if (screen.status === "loading")
    return (
      <div className="shopping-flow stack">
        <p className="muted empty" role="status">
          {t("Loading cart…")}
        </p>
      </div>
    );
  if (screen.status === "error")
    return (
      <div className="shopping-flow stack">
        <p className="warning" role="alert">
          {t("We could not load your cart. Reload to try again.")}
        </p>
      </div>
    );
  if (!lines.length)
    return (
      <div className="shopping-flow stack">
        <CartLinesPanel lines={lines} />
      </div>
    );
  return (
    <div className="shopping-flow stack">
      <h1>{t("Shopping cart")}</h1>
      <div className="checkout-columns">
        <CartLinesPanel lines={lines} />
        <aside className="purchase-panel stack order-summary">
          <h2>{t("Order summary")}</h2>
          <div className="between muted">
            <span>{t("Items")}</span>
            <b>{lines.reduce((n, line) => n + line.quantity, 0)}</b>
          </div>
          <CartTotals lines={lines} />
          <div className="payment-note stack">
            <strong className="inline">
              <Banknote size={19} />
              {t("Cash on delivery")}
            </strong>
            <small>{t("Demo order only. No payment or shipment.")}</small>
          </div>
          <button
            className="primary"
            disabled={invalid}
            onClick={openCheckout}
          >
            {t("Checkout")}
            <ArrowRight className="direction" size={18} />
          </button>
          <button
            className="text-link"
            onClick={() => openScope("Shop all")}
          >
            {t("Continue shopping")}
          </button>
        </aside>
      </div>
    </div>
  );
}
