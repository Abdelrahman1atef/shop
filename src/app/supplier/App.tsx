import { useMemo, useEffect } from "react";
import { useUiStore } from "../../shared/state/ui_store";
import { RouterProvider } from "react-router";
import { Marketplace } from "../../features/market-preview/presentation/views/MarketplaceView";
import { SupplierPortalView } from "../../features/market-preview/presentation/views/SupplierPortalView";
import { SupplierProviders } from "./providers";
import { createSupplierRouter } from "./router";

/** The supplier application root. */
export function Supplier() {
  const router = useMemo(() => createSupplierRouter(), []);
  useEffect(() => {
    useUiStore.getState().close();
  }, []);
  return (
    <SupplierProviders>
      <Marketplace app="supplier" preview={<SupplierPortalView />}>
        <RouterProvider router={router} />
      </Marketplace>
    </SupplierProviders>
  );
}
