import type { RouteObject } from "react-router";
import { createAppRouter } from "../../core/router/app_router";
import { homeRoutes } from "../../features/home/router/home_routes";
import { catalogRoutes } from "../../features/catalog/router/catalog_routes";
import { productDetailsRoutes } from "../../features/product-details/router/product_details_routes";
import { cartRoutes } from "../../features/cart/router/cart_routes";
import { checkoutRoutes } from "../../features/checkout/router/checkout_routes";
import { ordersRoutes } from "../../features/orders/router/orders_routes";
import { storePagesRoutes } from "../../features/store-pages/router/store_pages_routes";
import { StoreLayout } from "./layout/StoreLayout";

export const storefrontRoutes: RouteObject[] = [
  {
    path: "/",
    element: <StoreLayout />,
    children: [
      ...homeRoutes,
      ...catalogRoutes,
      ...productDetailsRoutes,
      ...cartRoutes,
      ...checkoutRoutes,
      ...ordersRoutes,
      ...storePagesRoutes,
    ],
  },
];

export const storefrontRouter = createAppRouter(storefrontRoutes);
