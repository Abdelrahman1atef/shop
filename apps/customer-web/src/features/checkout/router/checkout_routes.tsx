import type { RouteObject } from "react-router";
import { lazy } from "react";

const CheckoutScreen = lazy(() =>
  import("../presentation/views/CheckoutView").then((module) => ({ default: module.CheckoutView })),
);

export const checkoutRoutes: RouteObject[] = [
  { path: "checkout", element: <CheckoutScreen /> },
];
