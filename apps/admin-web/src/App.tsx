import { useMemo, useEffect } from "react";
import { useUiStore } from "@shop/shared/state/ui_store";
import { RouterProvider } from "react-router";
import { Marketplace } from "@shop/shared/features/market-preview/presentation/views/MarketplaceView";
import { MarketAdminView } from "@shop/shared/features/market-preview/presentation/views/MarketAdminView";
import { AdminProviders } from "./providers";
import { createAdminRouter } from "./router";

/** The admin application root. */
export function Admin() {
  const router = useMemo(() => createAdminRouter(), []);
  useEffect(() => {
    useUiStore.getState().close();
  }, []);
  return (
    <AdminProviders>
      <Marketplace app="admin" preview={<MarketAdminView />}>
        <RouterProvider router={router} />
      </Marketplace>
    </AdminProviders>
  );
}
