import {
  BadgePercent,
  Box,
  ChartNoAxesCombined,
  ClipboardCheck,
  Files,
  GalleryHorizontal,
  LayoutDashboard,
  LayoutTemplate,
  LayoutGrid,
  MapPinned,
  Settings2,
  ShoppingBag,
  Truck,
  Users,
} from "lucide-react";
import { Suspense } from "react";
import { RouteFallback } from "@shop/core/ui";
import { Outlet } from "react-router";
import { WorkspaceShell } from "@shop/shared/presentation/widgets/WorkspaceShell";
import { useShop } from "@shop/shared/state/use_shop";
import { routeNames } from "@shop/core/router/route_names";

export function AdminWorkspaceLayout() {
  const { shop } = useShop();
  const pending =
    shop.proposals.filter((proposal) => !proposal.rejection).length +
    shop.products.filter((product) => product.status === "Pending").length;
  return (
    <WorkspaceShell
      role="admin"
      tabs={[
        { path: routeNames.admin.overview, label: "Overview", icon: LayoutDashboard },
        { path: routeNames.admin.products, label: "Products", icon: Box },
        { path: routeNames.admin.packages, label: "Packages & offers", icon: BadgePercent },
        { path: routeNames.admin.categories, label: "Categories", icon: LayoutGrid },
        { path: routeNames.admin.suppliers, label: "Suppliers", icon: Truck },
        { path: routeNames.admin.customers, label: "Customers", icon: Users },
        { path: routeNames.admin.reviews, label: "Reviews", icon: ClipboardCheck, badge: pending },
        { path: routeNames.admin.orders, label: "Orders", icon: ShoppingBag },
        { path: routeNames.admin.deliveryZones, label: "Delivery zones", icon: MapPinned },
        { path: routeNames.admin.accounting, label: "Accounting", icon: ChartNoAxesCombined },
        { path: routeNames.admin.home, label: "Home page", icon: LayoutTemplate },
        { path: routeNames.admin.banners, label: "Home banners", icon: GalleryHorizontal },
        { path: routeNames.admin.storePages, label: "Store pages", icon: Files },
        { path: routeNames.admin.settings, label: "Settings", icon: Settings2 },
      ]}
    >
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </WorkspaceShell>
  );
}
