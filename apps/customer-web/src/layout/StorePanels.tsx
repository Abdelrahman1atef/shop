import { useLocale } from "@shop/core/i18n";
import { LanguageSwitch } from "@shop/core/ui";
import { AppearanceToggle } from "@shop/shared/presentation/widgets/AppearanceToggle";
import { routeNames } from "@shop/core/router/route_names";
import { Dialog } from "@shop/shared/presentation/widgets/AppDialog";
import { AppLinks } from "@shop/shared/presentation/widgets/AppLinks";
import { useShop } from "@shop/shared/state/use_shop";
import { useUiStore } from "@shop/shared/state/ui_store";
import { useSession, sessionStoreFor } from "@shop/shared/state/session";
import { QuickCartPanel } from "../features/cart/presentation/sections/QuickCartPanel";
import { CategoryStripSection } from "../features/home/presentation/sections/CategoryStripSection";
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";

/** Shell dialogs shared by the header: quick cart, categories and account. */
export function StorePanels() {
  const { t, label } = useLocale();
  const { shop } = useShop();
  const session = useSession("customer");
  const signOut = sessionStoreFor("customer").getState().signOut;
  const panel = useUiStore((state) => state.panel);
  const close = useUiStore((state) => state.close);
  const navigate = useNavigate();
  const location = useLocation();
  /**
   * A dialog is a question about the page behind it, so it ends with that page. Clicking a
   * category used to change the route and leave the panel sitting on top of the screen the buyer
   * had just asked for, and it stayed there through the next routes too.
   */
  useEffect(() => {
    close();
  }, [location.key, close]);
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
          {session ? (
            <strong className="account-name">{label(session)}</strong>
          ) : (
            <button
              className="primary"
              onClick={() => {
                close();
                navigate(routeNames.customer.signIn);
              }}
            >
              {t("Log in or sign up")}
            </button>
          )}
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
          {session && (
            <button
              className="secondary"
              onClick={() => {
                signOut();
                close();
              }}
            >
              {t("Sign out")}
            </button>
          )}
          <AppLinks />
        </div>
      )}
      {panel === "cart" && <QuickCartPanel />}
    </Dialog>
  );
}
