import type { RouteObject } from "react-router";
import { OrdersView } from "../presentation/views/OrdersView";
import { OrderDetailView } from "../presentation/views/OrderDetailView";
import { OrderBoardView } from "../presentation/views/OrderBoardView";
import { routeNames } from "@shop/core/router/route_names";
import { RequireSession } from "../../../presentation/widgets/RequireSession";

export const ordersRoutes: RouteObject[] = [
  {
    path: "orders",
    element: (
      <RequireSession>
        <OrdersView />
      </RequireSession>
    ),
  },
  {
    path: "orders/:id",
    element: (
      <RequireSession>
        <OrderDetailView />
      </RequireSession>
    ),
  },
];

/** Admin order board: same feature, management view. */
export const orderBoardRoutes: RouteObject[] = [
  { path: routeNames.admin.orders, element: <OrderBoardView /> },
];
