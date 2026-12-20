import type { RouteObject } from "react-router";
import { createAppRouter } from "@shop/core/router/app_router";
import { RouteErrorView } from "@shop/shared/presentation/widgets/RouteErrorView";
import { routeNames } from "@shop/core/router/route_names";
import { productsRoutes } from "@shop/shared/features/products/router/products_routes";
import { accountingRoutes } from "@shop/shared/features/accounting/router/accounting_routes";
import { SupplierWorkspaceLayout } from "./layout/WorkspaceLayout";
import { OverviewView } from "@shop/shared/features/products/presentation/views/OverviewView";
import { ReviewsView } from "@shop/shared/features/reviews/presentation/views/ReviewsView";
import { ProductListSection } from "@shop/shared/features/products/presentation/sections/ProductListSection";
import { SupplierCategoriesView } from "./views/SupplierCategoriesView";
import { SupplierStorePagesView } from "./views/SupplierStorePagesView";

export const supplierRoutes: RouteObject[] = [
  {
    path: "/",
    element: <SupplierWorkspaceLayout />,
    children: [
      {
        // A pathless group: a screen that throws is replaced inside the layout,
        // so the header, navigation and history stay usable.
        errorElement: <RouteErrorView />,
        children: [
          ...productsRoutes("supplier"),
          ...accountingRoutes("supplier"),
          {
            path: routeNames.supplier.reviews,
            element: (
              <ReviewsView
                role="supplier"
                productsSection={(paused) => (
                  <ProductListSection
                    role="supplier"
                    paused={paused}
                    fixedStatus="Pending"
                    onEdit={() => undefined}
                    onReject={() => undefined}
                  />
                )}
              />
            ),
          },
          {
            path: routeNames.supplier.categories,
            element: <SupplierCategoriesView />,
          },
          {
            path: routeNames.supplier.storePages,
            element: <SupplierStorePagesView />,
          },
          { path: "*", element: <OverviewView role="supplier" /> },
        ],
      },
    ],
  },
];

export function createSupplierRouter() {
  return createAppRouter(supplierRoutes);
}
