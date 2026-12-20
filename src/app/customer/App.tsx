import { RouterProvider } from "react-router";
import { Marketplace } from "../../features/market-preview/presentation/views/MarketplaceView";
import { MarketStoreView } from "../../features/market-preview/presentation/views/MarketStoreView";
import { StorefrontProviders } from "./providers";
import { storefrontRouter } from "./router";
import "./styles/shop.css";

/** The customer application root. */
export function Storefront() {
  return (
    <StorefrontProviders>
      <Marketplace app="store" preview={<MarketStoreView />}>
        <RouterProvider router={storefrontRouter} />
      </Marketplace>
    </StorefrontProviders>
  );
}
