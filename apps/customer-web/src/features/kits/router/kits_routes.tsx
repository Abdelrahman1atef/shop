import type { RouteObject } from "react-router";
import { routeNames } from "@shop/core/router/route_names";
import { KitsView } from "../presentation/views/KitsView";

export const kitsRoutes: RouteObject[] = [
  { path: routeNames.customer.kits.slice(1), element: <KitsView /> },
];
