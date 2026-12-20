import { RouterProvider } from "react-router";
import { Marketplace } from "../../features/market-preview/presentation/views/MarketplaceView";
import { SupplierPortalView } from "../../features/market-preview/presentation/views/SupplierPortalView";
import { SupplierProviders } from "./providers";
import { supplierRouter } from "./router";

/** The supplier application root. */
export function Supplier() {
  return (
    <SupplierProviders>
      <Marketplace app="supplier" preview={<SupplierPortalView />}>
        <RouterProvider router={supplierRouter} />
      </Marketplace>
    </SupplierProviders>
  );
}
