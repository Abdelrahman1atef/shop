import type { RouteObject } from "react-router";
import { OrdersView } from "../presentation/views/OrdersView";
import { OrderDetailView } from "../presentation/views/OrderDetailView";
import { OrderBoardView } from "../presentation/views/OrderBoardView";
import { routeNames } from "../../../core/router/route_names";

export const ordersRoutes: RouteObject[] = [
  { path: "orders", element: <OrdersView /> },
  { path: "orders/:id", element: <OrderDetailView /> },
];

/** Admin order board: same feature, management view. */
export const orderBoardRoutes: RouteObject[] = [
  { path: routeNames.admin.orders, element: <OrderBoardView /> },
];
