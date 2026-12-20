import { useMemo, useEffect } from "react";
import { useUiStore } from "@shop/shared/state/ui_store";
import { RouterProvider } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { AppErrorBoundary } from "@shop/core/ui";
import { ShopGate } from "@shop/shared/presentation/widgets/ShopGate";
import { SupplierProviders } from "./providers";
import { createSupplierRouter } from "./router";

/** The supplier application root. */
export function Supplier() {
  const { t } = useLocale();
  const router = useMemo(() => createSupplierRouter(), []);
  useEffect(() => {
    useUiStore.getState().close();
  }, []);
  return (
    <AppErrorBoundary
      title={t("Something went wrong.")}
      detail={t("This screen could not be shown. Reload to try again.")}
      actionLabel={t("Reload")}
    >
      <SupplierProviders>
        <ShopGate>
          <RouterProvider router={router} />
        </ShopGate>
      </SupplierProviders>
    </AppErrorBoundary>
  );
}
