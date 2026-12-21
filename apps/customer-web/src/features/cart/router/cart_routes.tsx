import type { RouteObject } from "react-router";
import { lazy } from "react";

const CartScreen = lazy(() =>
  import("../presentation/views/CartView").then((module) => ({ default: module.CartView })),
);

export const cartRoutes: RouteObject[] = [{ path: "cart", element: <CartScreen /> }];
