import { Marketplace } from "../../core/ui/Market";
import { MarketAdmin } from "../features/MarketAdmin";
import { createRoot } from "react-dom/client";
import { ShopProvider } from "../../core/ui/ShopProvider";
import { Admin } from "../features/Admin";
createRoot(document.getElementById("root")!).render(
  <ShopProvider>
    <Marketplace app="admin" preview={<MarketAdmin />}>
      <Admin />
    </Marketplace>
  </ShopProvider>,
);
