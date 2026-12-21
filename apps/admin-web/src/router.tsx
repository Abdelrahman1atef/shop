import type { RouteObject } from "react-router";
import { createAppRouter } from "@shop/core/router/app_router";
import { RouteErrorView } from "@shop/shared/presentation/widgets/RouteErrorView";
import { routeNames } from "@shop/core/router/route_names";
import { productsRoutes } from "@shop/shared/features/products/router/products_routes";
import { categoriesRoutes } from "@shop/shared/features/categories/router/categories_routes";
import { accountingRoutes } from "@shop/shared/features/accounting/router/accounting_routes";
import { deliveryZonesRoutes } from "./features/delivery-zones/router/delivery_zones_routes";
import { storePagesAdminRoutes } from "@shop/shared/features/store-pages/router/store_pages_admin_routes";
import { settingsRoutes } from "./features/settings/router/settings_routes";
import { homePageRoutes } from "./features/home-page/router/home_page_routes";
import { suppliersRoutes } from "./features/suppliers/router/suppliers_routes";
import { customersRoutes } from "./features/customers/router/customers_routes";
import { orderBoardRoutes } from "@shop/shared/features/orders/router/orders_routes";
import { AdminWorkspaceLayout } from "./layout/WorkspaceLayout";
import { OverviewView } from "@shop/shared/features/products/presentation/views/OverviewView";
import { ProductListSection } from "@shop/shared/features/products/presentation/sections/ProductListSection";
import { lazy } from "react";

const ReviewsScreen = lazy(() =>
  import("@shop/shared/features/reviews/presentation/views/ReviewsView").then((module) => ({ default: module.ReviewsView })),
);

export const adminRoutes: RouteObject[] = [
  {
    path: "/",
    element: <AdminWorkspaceLayout />,
    children: [
      {
        // A pathless group: a screen that throws is replaced inside the layout,
        // so the header, navigation and history stay usable.
        errorElement: <RouteErrorView />,
        children: [
          ...productsRoutes("admin"),
          ...categoriesRoutes("admin"),
          ...suppliersRoutes,
          ...customersRoutes,
          ...accountingRoutes("admin"),
          ...deliveryZonesRoutes,
          ...storePagesAdminRoutes("admin"),
          ...homePageRoutes,
          ...settingsRoutes,
          ...orderBoardRoutes,
          {
            path: routeNames.admin.reviews,
            element: (
              <ReviewsScreen
                role="admin"
                productsSection={(paused) => (
                  <ProductListSection
                    role="admin"
                    paused={paused}
                    fixedStatus="Pending"
                    onEdit={() => undefined}
                    onReject={() => undefined}
                  />
                )}
              />
            ),
          },
          { path: "*", element: <OverviewView role="admin" /> },
        ],
      },
    ],
  },
];

export function createAdminRouter() {
  return createAppRouter(adminRoutes);
}
