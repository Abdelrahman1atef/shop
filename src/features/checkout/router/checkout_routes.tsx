import type { RouteObject } from "react-router";
import { CheckoutView } from "../presentation/views/CheckoutView";

export const checkoutRoutes: RouteObject[] = [
  { path: "checkout", element: <CheckoutView /> },
];
