import type { RouteObject } from "react-router";
import { routeNames } from "@shop/core/router/route_names";
import { ListsView } from "../presentation/views/ListsView";
import { ListView } from "../presentation/views/ListView";

export const listsRoutes: RouteObject[] = [
  { path: routeNames.customer.lists.slice(1), element: <ListsView /> },
  { path: routeNames.customer.lists.slice(1) + "/:id", element: <ListView /> },
];
