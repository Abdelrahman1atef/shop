import { useMemo, useEffect } from "react";
import { useUiStore } from "@shop/shared/state/ui_store";
import { RouterProvider } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { useLocationKey } from "@shop/core/router/use_location_key";
import { AppErrorBoundary } from "@shop/core/ui";
import { ShopGate } from "@shop/shared/presentation/widgets/ShopGate";
import { StorefrontProviders } from "./providers";
import { createCustomerRouter } from "./router";
import "./styles/shop.css";

/** The customer application root. */
export function Storefront() {
  const { t } = useLocale();
  const route = useLocationKey();
  const router = useMemo(() => createCustomerRouter(), []);
  useEffect(() => {
    useUiStore.getState().close();
  }, []);
  return (
    <AppErrorBoundary
      app="storefront"
      resetKey={route}
      title={t("Something went wrong.")}
      detail={t("This screen could not be shown. Reload to try again.")}
      actionLabel={t("Reload")}
    >
      <StorefrontProviders>
        <ShopGate>
          <RouterProvider router={router} />
        </ShopGate>
      </StorefrontProviders>
    </AppErrorBoundary>
  );
}
