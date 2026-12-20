import {
  BadgePercent,
  Box,
  ChartNoAxesCombined,
  ClipboardCheck,
  Files,
  LayoutDashboard,
  LayoutGrid,
} from "lucide-react";
import { Outlet } from "react-router";
import { WorkspaceShell } from "../../../shared/presentation/widgets/WorkspaceShell";
import { useShop } from "../../../shared/state/use_shop";
import { routeNames } from "../../../core/router/route_names";

export function SupplierWorkspaceLayout() {
  const { shop } = useShop();
  const pending =
    shop.products.filter(
      (product) => product.owner === "supplier" && product.status === "Pending",
    ).length +
    shop.proposals.filter(
      (proposal) => !proposal.rejection && !proposal.rejection,
    ).length;
  return (
    <WorkspaceShell
      role="supplier"
      tabs={[
        { path: routeNames.supplier.overview, label: "Overview", icon: LayoutDashboard },
        { path: routeNames.supplier.products, label: "Products", icon: Box },
        { path: routeNames.supplier.packages, label: "Packages & offers", icon: BadgePercent },
        { path: routeNames.supplier.categories, label: "Categories", icon: LayoutGrid },
        { path: routeNames.supplier.reviews, label: "Reviews", icon: ClipboardCheck, badge: pending },
        { path: routeNames.supplier.accounting, label: "Accounting", icon: ChartNoAxesCombined },
        { path: routeNames.supplier.storePages, label: "Store pages", icon: Files },
      ]}
    >
      <Outlet />
    </WorkspaceShell>
  );
}
