import type { RouteObject } from "react-router";
import { createAppRouter } from "../../core/router/app_router";
import { routeNames } from "../../core/router/route_names";
import { productsRoutes } from "../../features/products/router/products_routes";
import { categoriesRoutes } from "../../features/categories/router/categories_routes";
import { accountingRoutes } from "../../features/accounting/router/accounting_routes";
import { deliveryZonesRoutes } from "../../features/delivery-zones/router/delivery_zones_routes";
import { storePagesAdminRoutes } from "../../features/store-pages/router/store_pages_routes";
import { settingsRoutes } from "../../features/settings/router/settings_routes";
import { orderBoardRoutes } from "../../features/orders/router/orders_routes";
import { AdminWorkspaceLayout } from "./layout/WorkspaceLayout";
import { OverviewView } from "../../features/products/presentation/views/OverviewView";
import { ReviewsView } from "./views/ReviewsView";

export const adminRoutes: RouteObject[] = [
  {
    path: "/",
    element: <AdminWorkspaceLayout />,
    children: [
      ...productsRoutes("admin"),
      ...categoriesRoutes("admin"),
      ...accountingRoutes("admin"),
      ...deliveryZonesRoutes,
      ...storePagesAdminRoutes("admin"),
      ...settingsRoutes,
      ...orderBoardRoutes,
      { path: routeNames.admin.reviews, element: <ReviewsView role="admin" /> },
      { path: "*", element: <OverviewView role="admin" /> },
    ],
  },
];

export function createAdminRouter() {
  return createAppRouter(adminRoutes);
  }

