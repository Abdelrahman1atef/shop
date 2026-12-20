import { useLocale } from "@shop/core/i18n";
import { LanguageSwitch } from "@shop/core/ui";
import { AppearanceToggle } from "@shop/shared/presentation/widgets/AppearanceToggle";
import { routeNames } from "@shop/core/router/route_names";
import { Dialog } from "@shop/shared/presentation/widgets/AppDialog";
import { AppLinks } from "@shop/shared/presentation/widgets/AppLinks";
import { useShop } from "@shop/shared/state/use_shop";
import { useUiStore } from "@shop/shared/state/ui_store";
import { QuickCartPanel } from "../features/cart/presentation/sections/QuickCartPanel";
import { CategoryStripSection } from "../features/home/presentation/sections/CategoryStripSection";
import { useNavigate } from "react-router";

/** Shell dialogs shared by the header: quick cart, categories and account. */
export function StorePanels() {
  const { t } = useLocale();
  const { shop } = useShop();
  const panel = useUiStore((state) => state.panel);
  const close = useUiStore((state) => state.close);
  const navigate = useNavigate();
  if (!panel) return null;
  return (
    <Dialog
      key={panel}
      title={t(panel === "cart" ? "Cart" : panel === "account" ? "Account" : "All categories")}
      close={close}
    >
      {panel === "categories" && (
        <CategoryStripSection
          categories={shop.categories.filter((category) => category.listed)}
        />
      )}
      {panel === "account" && (
        <div className="stack">
          <button
            className="secondary"
            onClick={() => {
              close();
              navigate(routeNames.customer.orders);
            }}
          >
            {t("My orders")}
          </button>
          <button
            className="secondary"
            onClick={() => {
              close();
              navigate(routeNames.customer.lists);
            }}
          >
            {t("My lists")}
          </button>
          <button
            className="secondary"
            onClick={() => {
              close();
              navigate(routeNames.customer.collection("Wishlist"));
            }}
          >
            {t("Wishlist")}
          </button>
          <div className="between">
            <LanguageSwitch />
            <AppearanceToggle />
          </div>
          <AppLinks />
        </div>
      )}
      {panel === "cart" && <QuickCartPanel />}
    </Dialog>
  );
}
