import type { RouteObject } from "react-router";
import { createAppRouter } from "../../core/router/app_router";
import { routeNames } from "../../core/router/route_names";
import { productsRoutes } from "../../features/products/router/products_routes";
import { categoriesRoutes } from "../../features/categories/router/categories_routes";
import { accountingRoutes } from "../../features/accounting/router/accounting_routes";
import { storePagesAdminRoutes } from "../../features/store-pages/router/store_pages_routes";
import { SupplierWorkspaceLayout } from "./layout/WorkspaceLayout";
import { ReviewsView } from "../admin/views/ReviewsView";

export const supplierRoutes: RouteObject[] = [
  {
    path: "/",
    element: <SupplierWorkspaceLayout />,
    children: [
      ...productsRoutes("supplier"),
      ...categoriesRoutes("supplier"),
      ...accountingRoutes("supplier"),
      ...storePagesAdminRoutes("supplier"),
      { path: routeNames.supplier.reviews, element: <ReviewsView role="supplier" /> },
    ],
  },
];

export const supplierRouter = createAppRouter(supplierRoutes);
