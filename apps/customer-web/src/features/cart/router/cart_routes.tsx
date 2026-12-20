import type { RouteObject } from "react-router";
import { CartView } from "../presentation/views/CartView";

export const cartRoutes: RouteObject[] = [{ path: "cart", element: <CartView /> }];
