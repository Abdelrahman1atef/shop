import { useMemo, useEffect, type ReactNode } from "react";
import { useUiStore } from "@shop/shared/state/ui_store";
import { RouterProvider } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { useLocationKey } from "@shop/core/router/use_location_key";
import { AppErrorBoundary } from "@shop/core/ui";
import { ShopGate } from "@shop/shared/presentation/widgets/ShopGate";
import { SignInScreen } from "@shop/shared/presentation/widgets/SignInScreen";
import { AuthLayout } from "@shop/shared/presentation/layout/AuthLayout";
import { useSession } from "@shop/shared/state/session";
import { SupplierProviders } from "./providers";
import { createSupplierRouter } from "./router";

/** The supplier portal has no guest mode: no session, no route, only the sign-in screen. */
function SupplierGate({ children }: { children: ReactNode }) {
  const session = useSession("supplier");
  if (!session) {
    // The same auth frame the storefront uses, speaking to a seller instead of a clinic.
    return (
      <AuthLayout audience="supplier">
        <SignInScreen role="supplier" />
      </AuthLayout>
    );
  }
  return <>{children}</>;
}

/** The supplier application root. */
export function Supplier() {
  const { t } = useLocale();
  const route = useLocationKey();
  const router = useMemo(() => createSupplierRouter(), []);
  useEffect(() => {
    useUiStore.getState().close();
  }, []);
  return (
    <AppErrorBoundary
      app="supplier"
      resetKey={route}
      title={t("Something went wrong.")}
      detail={t("This screen could not be shown. Reload to try again.")}
      actionLabel={t("Reload")}
    >
      <SupplierProviders>
        <ShopGate>
          <SupplierGate>
            <RouterProvider router={router} />
          </SupplierGate>
        </ShopGate>
      </SupplierProviders>
    </AppErrorBoundary>
  );
}
