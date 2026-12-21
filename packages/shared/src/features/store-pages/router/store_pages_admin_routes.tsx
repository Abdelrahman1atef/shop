import type { RouteObject } from "react-router";
import { lazy } from "react";

const StorePagesScreen = lazy(() =>
  import("../presentation/views/StorePagesView").then((module) => ({ default: module.StorePagesView })),
);

/** Admin and supplier page editor; `banners` swaps in the banner editor. */
export function storePagesAdminRoutes(
  role: "admin" | "supplier",
): RouteObject[] {
  return [
    {
      path: "store-pages",
      element: <StorePagesScreen key="pages" role={role} />,
    },
    { path: "banners", element: <StorePagesScreen key="banners" role="admin" banners /> },
  ];
}
