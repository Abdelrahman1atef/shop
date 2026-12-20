import type { RouteObject } from "react-router";
import { OrdersView } from "../presentation/views/OrdersView";
import { OrderDetailView } from "../presentation/views/OrderDetailView";

export const ordersRoutes: RouteObject[] = [
  { path: "orders", element: <OrdersView /> },
  { path: "orders/:id", element: <OrderDetailView /> },
];
