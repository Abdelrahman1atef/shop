import type { RouteObject } from "react-router";
import { routeNames } from "@shop/core/router/route_names";
import { ListsView } from "../presentation/views/ListsView";
import { ListView } from "../presentation/views/ListView";
import { RequireSession } from "@shop/shared/presentation/widgets/RequireSession";

export const listsRoutes: RouteObject[] = [
  {
    path: routeNames.customer.lists.slice(1),
    element: (
      <RequireSession>
        <ListsView />
      </RequireSession>
    ),
  },
  {
    path: routeNames.customer.lists.slice(1) + "/:id",
    element: (
      <RequireSession>
        <ListView />
      </RequireSession>
    ),
  },
];
