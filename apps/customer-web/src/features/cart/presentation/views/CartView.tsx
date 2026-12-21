import { ArrowRight, Banknote } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { SkeletonRows, SkeletonGroup } from "@shop/core/ui";
import { CartTotals } from "@shop/shared/presentation/widgets/cart/CartTotals";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { cartInvalid } from "@shop/shared/domain/cart";
import { useShopReload } from "@shop/shared/state/use_shop";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { useCartScreen } from "../../state/use_cart_screen";
import { CartLinesPanel } from "../sections/CartLinesPanel";
import "../../../../styles/checkout.css";

export function CartView() {
  const { t, number } = useLocale();
  const screen = useCartScreen();
  const reload = useShopReload();
  const { openCheckout, openScope } = useStorefrontNavigation();
  const lines = screen.status === "success" ? screen.lines : [];
  const invalid = cartInvalid(lines);
  return (
    <div className="shopping-flow stack">
      <h1>{t("Shopping cart")}</h1>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading cart…")}>
            <SkeletonRows count={3} />
          </SkeletonGroup>
        }
        empty={
          lines.length
            ? undefined
            : {
                title: t("Your cart is empty."),
                detail: t("Add a product to start a demo order."),
                action: {
                  label: t("Continue shopping"),
                  onClick: () => openScope("Shop all"),
                },
              }
        }
        errorTitle={t("We could not load your cart.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
        <div className="checkout-columns">
          <CartLinesPanel lines={lines} />
          <aside className="purchase-panel stack order-summary">
            <h2>{t("Order summary")}</h2>
            <div className="between muted">
              <span>{t("Items")}</span>
              <b>{number(lines.reduce((n, line) => n + line.quantity, 0))}</b>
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
            <button className="text-link" onClick={() => openScope("Shop all")}>
              {t("Continue shopping")}
            </button>
          </aside>
        </div>
      </ScreenState>
    </div>
  );
}
