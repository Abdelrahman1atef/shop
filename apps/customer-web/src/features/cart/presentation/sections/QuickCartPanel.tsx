import { ArrowRight } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { CartLinesList } from "@shop/shared/presentation/widgets/cart/CartLinesList";
import { CartTotals } from "@shop/shared/presentation/widgets/cart/CartTotals";
import { cartInvalid } from "@shop/shared/domain/cart";
import { useUiStore } from "@shop/shared/state/ui_store";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { useCartScreen } from "../../state/use_cart_screen";

/** The quick cart that opens after adding an item. */
export function QuickCartPanel() {
  const { t } = useLocale();
  const screen = useCartScreen();
  const close = useUiStore((state) => state.close);
  const { openCart, openCheckout, openScope } = useStorefrontNavigation();
  const lines = screen.status === "success" ? screen.lines : [];
  if (screen.status === "loading")
    return (
      <p className="muted empty" role="status">
        {t("Loading cart…")}
      </p>
    );
  if (screen.status === "error")
    return (
      <p className="warning" role="alert">
        {t("We could not load your cart. Reload to try again.")}
      </p>
    );
  if (!lines.length)
    return (
      <div className="stack">
        <p className="muted empty">{t("Your cart is empty.")}</p>
        <button
          className="secondary"
          onClick={() => {
            close();
            openScope("Shop all");
          }}
        >
          {t("Browse the catalogue")}
        </button>
      </div>
    );
  return (
    <>
      <CartLinesList lines={lines} />
      <CartTotals lines={lines} />
      <button
        className="primary"
        disabled={cartInvalid(lines)}
        onClick={() => {
          close();
          openCheckout();
        }}
      >
        {t("Checkout")}
        <ArrowRight className="direction" size={18} />
      </button>
      <button
        className="secondary"
        onClick={() => {
          close();
          openCart();
        }}
      >
        {t("View cart")}
      </button>
      <button className="text-link" onClick={close}>
        {t("Continue shopping")}
      </button>
    </>
  );
}
