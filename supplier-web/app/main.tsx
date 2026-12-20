import { Marketplace } from "../../core/ui/Market";
import { SupplierPortal } from "../features/SupplierPortal";
import { createRoot } from "react-dom/client";
import { ShopProvider } from "../../core/ui/ShopProvider";
import { Supplier } from "../features/Supplier";
createRoot(document.getElementById("root")!).render(
  <ShopProvider>
    <Marketplace app="supplier" preview={<SupplierPortal />}>
      <Supplier />
    </Marketplace>
  </ShopProvider>,
);
