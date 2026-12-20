import { Marketplace } from "../../core/ui/Market";
import { MarketStore } from "../features/MarketStore";
import { createRoot } from "react-dom/client";
import { ShopProvider } from "../../core/ui/ShopProvider";
import { Storefront } from "../features/Storefront";
import "../features/shop.css";
createRoot(document.getElementById("root")!).render(
  <ShopProvider>
    <Marketplace app="store" preview={<MarketStore />}>
      <Storefront />
    </Marketplace>
  </ShopProvider>,
);
