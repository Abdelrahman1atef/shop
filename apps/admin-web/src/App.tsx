import { useMemo, useEffect } from "react";
import { useUiStore } from "@shop/shared/state/ui_store";
import { RouterProvider } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { useLocationKey } from "@shop/core/router/use_location_key";
import { AppErrorBoundary } from "@shop/core/ui";
import { ShopGate } from "@shop/shared/presentation/widgets/ShopGate";
import { AdminProviders } from "./providers";
import { createAdminRouter } from "./router";

/** The admin application root. */
export function Admin() {
  const { t } = useLocale();
  const route = useLocationKey();
  const router = useMemo(() => createAdminRouter(), []);
  useEffect(() => {
    useUiStore.getState().close();
  }, []);
  return (
    <AppErrorBoundary
      app="admin"
      resetKey={route}
      title={t("Something went wrong.")}
      detail={t("This screen could not be shown. Reload to try again.")}
      actionLabel={t("Reload")}
    >
      <AdminProviders>
        <ShopGate>
          <RouterProvider router={router} />
        </ShopGate>
      </AdminProviders>
    </AppErrorBoundary>
  );
}
