import type { RouteObject } from "react-router";
import { createAppRouter } from "../../core/router/app_router";
import { routeNames } from "../../core/router/route_names";
import { productsRoutes } from "../../features/products/router/products_routes";
import { accountingRoutes } from "../../features/accounting/router/accounting_routes";
import { SupplierWorkspaceLayout } from "./layout/WorkspaceLayout";
import { OverviewView } from "../../features/products/presentation/views/OverviewView";
import { ReviewsView } from "./views/ReviewsView";
import { SupplierCategoriesView } from "./views/SupplierCategoriesView";
import { SupplierStorePagesView } from "./views/SupplierStorePagesView";

export const supplierRoutes: RouteObject[] = [
  {
    path: "/",
    element: <SupplierWorkspaceLayout />,
    children: [
      ...productsRoutes("supplier"),
      ...accountingRoutes("supplier"),
      { path: routeNames.supplier.reviews, element: <ReviewsView role="supplier" /> },
      { path: routeNames.supplier.categories, element: <SupplierCategoriesView /> },
      { path: routeNames.supplier.storePages, element: <SupplierStorePagesView /> },
      { path: "*", element: <OverviewView role="supplier" /> },
    ],
  },
];

export function createSupplierRouter() {
  return createAppRouter(supplierRoutes);
  }

