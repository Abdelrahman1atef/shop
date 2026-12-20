import { createHashRouter, RouterProvider, type RouteObject } from "react-router";

/**
 * The three apps keep the documented hash URLs (`/#/cart`), so routing is a
 * hash router: the same links work from any static host without a rewrite.
 */
export function createAppRouter(routes: RouteObject[]) {
  return createHashRouter(routes);
}

export function AppRouter({ routes }: { routes: RouteObject[] }) {
  return <RouterProvider router={createAppRouter(routes)} />;
}
