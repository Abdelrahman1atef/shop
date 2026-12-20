import { RouterProvider } from "react-router";
import { Marketplace } from "../../features/market-preview/presentation/views/MarketplaceView";
import { MarketAdminView } from "../../features/market-preview/presentation/views/MarketAdminView";
import { AdminProviders } from "./providers";
import { adminRouter } from "./router";

/** The admin application root. */
export function Admin() {
  return (
    <AdminProviders>
      <Marketplace app="admin" preview={<MarketAdminView />}>
        <RouterProvider router={adminRouter} />
      </Marketplace>
    </AdminProviders>
  );
}
