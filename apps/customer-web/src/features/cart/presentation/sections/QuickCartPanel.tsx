import { ArrowRight } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { CartLinesList } from "@shop/shared/presentation/widgets/cart/CartLinesList";
import { CartTotals } from "@shop/shared/presentation/widgets/cart/CartTotals";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { cartInvalid } from "@shop/shared/domain/cart";
import { useShopReload } from "@shop/shared/state/use_shop";
import { useUiStore } from "@shop/shared/state/ui_store";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { useCartScreen } from "../../state/use_cart_screen";

/** The quick cart that opens after adding an item. */
export function QuickCartPanel() {
  const { t } = useLocale();
  const screen = useCartScreen();
  const reload = useShopReload();
  const close = useUiStore((state) => state.close);
  const { openCart, openCheckout, openScope } = useStorefrontNavigation();
  const lines = screen.status === "success" ? screen.lines : [];
  return (
    <ScreenState
      screen={screen}
      loading={<p className="muted">{t("Loading cart…")}</p>}
      empty={
        lines.length
          ? undefined
          : {
              title: t("Your cart is empty."),
              action: {
                label: t("Browse the catalogue"),
                onClick: () => {
                  close();
                  openScope("Shop all");
                },
              },
            }
      }
      errorTitle={t("We could not load your cart.")}
      onRetry={reload}
      retryLabel={t("Retry")}
    >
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
    </ScreenState>
  );
}
