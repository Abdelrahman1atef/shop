import { useLocale } from "../../../core/i18n";
import { routeNames } from "../../../core/router/route_names";
import { Dialog } from "../../../shared/presentation/widgets/AppDialog";
import { AppLinks } from "../../../shared/presentation/widgets/AppLinks";
import { useShop } from "../../../shared/state/use_shop";
import { useUiStore } from "../../../shared/state/ui_store";
import { QuickCartPanel } from "../../../features/cart/presentation/sections/QuickCartPanel";
import { CategoryStripSection } from "../../../features/home/presentation/sections/CategoryStripSection";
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
        <>
          <h3>{t("Dr. Sara Ahmed")}</h3>
          <button
            className="secondary"
            onClick={() => {
              close();
              navigate(routeNames.customer.orders);
            }}
          >
            {t("My orders")}
          </button>
          <AppLinks />
        </>
      )}
      {panel === "cart" && <QuickCartPanel />}
    </Dialog>
  );
}
