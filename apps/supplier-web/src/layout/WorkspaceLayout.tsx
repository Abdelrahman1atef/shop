import {
  BadgePercent,
  Box,
  ChartNoAxesCombined,
  ClipboardCheck,
  LayoutDashboard,
  LayoutGrid,
} from "lucide-react";
import { Suspense } from "react";
import { RouteFallback } from "@shop/core/ui";
import { Outlet } from "react-router";
import { WorkspaceShell } from "@shop/shared/presentation/widgets/WorkspaceShell";
import { useShop } from "@shop/shared/state/use_shop";
import { routeNames } from "@shop/core/router/route_names";

export function SupplierWorkspaceLayout() {
  const { shop } = useShop();
  const pending =
    shop.products.filter(
      (product) => product.owner === "supplier" && product.status === "Pending",
    ).length +
    shop.proposals.filter(
      (proposal) => !proposal.rejection,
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
      ]}
    >
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </WorkspaceShell>
  );
}
