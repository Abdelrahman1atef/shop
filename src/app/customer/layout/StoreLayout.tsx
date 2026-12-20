import { useEffect } from "react";
import { Outlet, useLocation, useParams } from "react-router";
import { useLocale } from "../../../core/i18n";
import { useShop } from "../../../shared/state/use_shop";
import { configuredName, defaults } from "../../../shared/domain/options";
import { StoreHeader } from "./StoreHeader";
import { StoreFooter } from "./StoreFooter";
import { StorePanels } from "./StorePanels";

export function StoreLayout() {
  const { t, label, rtl } = useLocale();
  const { shop } = useShop();
  const location = useLocation();
  const params = useParams();
  useEffect(() => {
    const path = location.pathname;
    const flow =
      path === "/cart"
        ? "Shopping cart"
        : path === "/checkout"
          ? "Checkout"
          : path === "/orders"
            ? "My orders"
            : path.startsWith("/orders/")
              ? "Order details"
              : null;
    const page = path === "/about" ? shop.pages.about : path === "/privacy" ? shop.pages.privacy : null;
    const copy = page ? page[rtl ? "ar" : "en"] : null;
    const product = params.id
      ? shop.products.find((row) => row.id === params.id && row.status === "Published")
      : undefined;
    document.title = flow
      ? t(flow) + " | Kelancare"
      : copy
        ? copy.title + " | Kelancare"
        : params.id
          ? (product
              ? configuredName(label(product), defaults(product))
              : t("Product unavailable")) + " | Kelancare"
          : rtl
            ? "كيلان كير | مستلزمات الأسنان"
            : "Kelancare | Dental supplies";
  }, [location.pathname, params.id, rtl, label, t, shop]);
  return (
    <>
      <StoreHeader />
      <main className="wrap shop">
        <Outlet />
      </main>
      <StoreFooter />
      <StorePanels />
    </>
  );
}
