import type { RouteObject } from "react-router";
import { lazy } from "react";
import { routeNames } from "@shop/core/router/route_names";

const SuppliersScreen = lazy(() =>
  import("../presentation/views/SuppliersView").then((module) => ({ default: module.SuppliersView })),
);

export const suppliersRoutes: RouteObject[] = [
  { path: routeNames.customer.suppliers.slice(1), element: <SuppliersScreen /> },
];
