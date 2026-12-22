import type { RouteObject } from "react-router";
import { useParams } from "react-router";
import { createAppRouter } from "@shop/core/router/app_router";
import { RouteErrorView } from "@shop/shared/presentation/widgets/RouteErrorView";
import { routeNames } from "@shop/core/router/route_names";
import { homeRoutes } from "./features/home/router/home_routes";
import { SignInRouteView } from "./views/SignInRouteView";
import { RequireSession } from "@shop/shared/presentation/widgets/RequireSession";
import { lazy } from "react";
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
import { AuthLayout } from "@shop/shared/presentation/layout/AuthLayout";

const CollectionScreen = lazy(() =>
  import("./views/CollectionRouteView").then((module) => ({ default: module.CollectionRouteView })),
);

export const storefrontRoutes: RouteObject[] = [
  {
    // Sign-in and sign-up stand on their own: no header, no navigation, no footer.
    path: "/",
    element: <AuthLayout />,
    children: [
      { path: routeNames.customer.signIn, element: <SignInRouteView /> },
      { path: "/signup", element: <SignInRouteView mode="signup" /> },
    ],
  },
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
          {
            path: ":collection",
            element: <CollectionRoute />,
          },
          ...productDetailsRoutes,
          ...cartRoutes,
          ...checkoutRoutes,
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

/**
 * A collection is public, except the wishlist: it is a saved list, so it belongs to the person
 * whose list it is, and a guest is sent to the sign-in screen and brought back to it.
 */
function CollectionRoute() {
  const { collection = "" } = useParams();
  if (collection === "Wishlist")
    return (
      <RequireSession>
        <CollectionScreen />
      </RequireSession>
    );
  return <CollectionScreen />;
}

export function createCustomerRouter() {
  return createAppRouter(storefrontRoutes);
}
