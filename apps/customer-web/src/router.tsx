import type { RouteObject } from "react-router";
import { createAppRouter } from "@shop/core/router/app_router";
import { RouteErrorView } from "@shop/shared/presentation/widgets/RouteErrorView";
import { routeNames } from "@shop/core/router/route_names";
import { homeRoutes } from "./features/home/router/home_routes";
import { CollectionRouteView } from "./views/CollectionRouteView";
import { SignInRouteView } from "./views/SignInRouteView";
import { NotFoundView } from "./views/NotFoundView";
import { catalogRoutes } from "./features/catalog/router/catalog_routes";
import { productDetailsRoutes } from "./features/product-details/router/product_details_routes";
import { cartRoutes } from "./features/cart/router/cart_routes";
import { checkoutRoutes } from "./features/checkout/router/checkout_routes";
import { ordersRoutes } from "@shop/shared/features/orders/router/orders_routes";
import { listsRoutes } from "./features/lists/router/lists_routes";
import { kitsRoutes } from "./features/kits/router/kits_routes";
import { suppliersRoutes } from "./features/suppliers/router/suppliers_routes";
import { storePagesRoutes } from "@shop/shared/features/store-pages/router/store_pages_public_routes";
import { StoreLayout } from "./layout/StoreLayout";

export const storefrontRoutes: RouteObject[] = [
  {
    path: "/",
    element: <StoreLayout />,
    children: [
      {
        // A pathless group: a screen that throws is replaced inside the layout,
        // so the header, navigation and history stay usable.
        errorElement: <RouteErrorView />,
        children: [
          ...homeRoutes,
          ...catalogRoutes,
          { path: ":collection", element: <CollectionRouteView /> },
          ...productDetailsRoutes,
          ...cartRoutes,
          ...checkoutRoutes,
          {
            path: routeNames.customer.signIn,
            element: <SignInRouteView />,
          },
          ...ordersRoutes,
          ...listsRoutes,
          ...kitsRoutes,
          ...suppliersRoutes,
          ...storePagesRoutes,
          { path: "*", element: <NotFoundView /> },
        ],
      },
    ],
  },
];

export function createCustomerRouter() {
  return createAppRouter(storefrontRoutes);
}
