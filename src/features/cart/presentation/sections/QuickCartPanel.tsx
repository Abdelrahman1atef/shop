import { ArrowRight } from "lucide-react";
import { useLocale } from "../../../../core/i18n";
import { CartLinesList } from "../../../../shared/presentation/widgets/cart/CartLinesList";
import { CartTotals } from "../../../../shared/presentation/widgets/cart/CartTotals";
import { cartInvalid } from "../../../../shared/domain/cart";
import { useUiStore } from "../../../../shared/state/ui_store";
import { useStorefrontNavigation } from "../../../../shared/presentation/navigation/storefront_navigation";
import { useCartScreen } from "../../state/use_cart_screen";

/** The quick cart that opens after adding an item. */
export function QuickCartPanel() {
  const { t } = useLocale();
  const screen = useCartScreen();
  const close = useUiStore((state) => state.close);
  const { openCart, openCheckout } = useStorefrontNavigation();
  const lines = screen.status === "success" ? screen.lines : [];
  if (!lines.length) return null;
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
