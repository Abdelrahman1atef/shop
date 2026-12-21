import type { RouteObject } from "react-router";
import { lazy } from "react";
import { routeNames } from "@shop/core/router/route_names";

const KitsScreen = lazy(() =>
  import("../presentation/views/KitsView").then((module) => ({ default: module.KitsView })),
);

export const kitsRoutes: RouteObject[] = [
  { path: routeNames.customer.kits.slice(1), element: <KitsScreen /> },
];
