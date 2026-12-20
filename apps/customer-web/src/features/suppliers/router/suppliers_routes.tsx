import type { RouteObject } from "react-router";
import { routeNames } from "@shop/core/router/route_names";
import { SuppliersView } from "../presentation/views/SuppliersView";

export const suppliersRoutes: RouteObject[] = [
  { path: routeNames.customer.suppliers.slice(1), element: <SuppliersView /> },
];
