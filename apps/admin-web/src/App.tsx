import { useMemo, useEffect, type ReactNode } from "react";
import { useUiStore } from "@shop/shared/state/ui_store";
import { RouterProvider } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { useLocationKey } from "@shop/core/router/use_location_key";
import { AppErrorBoundary } from "@shop/core/ui";
import { ShopGate } from "@shop/shared/presentation/widgets/ShopGate";
import { SignInScreen } from "@shop/shared/presentation/widgets/SignInScreen";
import { useSession } from "@shop/shared/state/session";
import { AdminProviders } from "./providers";
import { createAdminRouter } from "./router";

/**
 * The admin app has no guest mode: without a session there is no route to reach, only the
 * sign-in screen. That is the whole of the gate, so a screen added later cannot forget it.
 */
function AdminGate({ children }: { children: ReactNode }) {
  const session = useSession("admin");
  if (!session) return <SignInScreen role="admin" />;
  return <>{children}</>;
}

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
          <AdminGate>
            <RouterProvider router={router} />
          </AdminGate>
        </ShopGate>
      </AdminProviders>
    </AppErrorBoundary>
  );
}
