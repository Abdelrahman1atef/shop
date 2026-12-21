import type { RouteObject } from "react-router";
import { lazy } from "react";
import { routeNames } from "@shop/core/router/route_names";
import { RequireSession } from "@shop/shared/presentation/widgets/RequireSession";

/** Both screens share the lists feature, so one chunk serves the list and the list itself. */
const ListsScreen = lazy(() =>
  import("../presentation/views/ListsView").then((module) => ({ default: module.ListsView })),
);

const ListScreen = lazy(() =>
  import("../presentation/views/ListView").then((module) => ({ default: module.ListView })),
);

export const listsRoutes: RouteObject[] = [
  {
    path: routeNames.customer.lists.slice(1),
    element: (
      <RequireSession>
        <ListsScreen />
      </RequireSession>
    ),
  },
  {
    path: routeNames.customer.lists.slice(1) + "/:id",
    element: (
      <RequireSession>
        <ListScreen />
      </RequireSession>
    ),
  },
];
