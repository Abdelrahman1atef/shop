import type { RouteObject } from "react-router";
import { lazy } from "react";
import { routeNames } from "@shop/core/router/route_names";
import { RequireSession } from "../../../presentation/widgets/RequireSession";

const OrdersScreen = lazy(() =>
  import("../presentation/views/OrdersView").then((module) => ({ default: module.OrdersView })),
);

const OrderDetailScreen = lazy(() =>
  import("../presentation/views/OrderDetailView").then((module) => ({ default: module.OrderDetailView })),
);

const OrderBoardScreen = lazy(() =>
  import("../presentation/views/OrderBoardView").then((module) => ({ default: module.OrderBoardView })),
);

export const ordersRoutes: RouteObject[] = [
  {
    path: "orders",
    element: (
      <RequireSession>
        <OrdersScreen />
      </RequireSession>
    ),
  },
  {
    path: "orders/:id",
    element: (
      <RequireSession>
        <OrderDetailScreen />
      </RequireSession>
    ),
  },
];

/** Admin order board: same feature, management view. */
export const orderBoardRoutes: RouteObject[] = [
  { path: routeNames.admin.orders, element: <OrderBoardScreen /> },
];
