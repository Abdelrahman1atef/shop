import type { RouteObject } from "react-router";
import { StorePagesView } from "../presentation/views/StorePagesView";

/** Admin and supplier page editor; `banners` swaps in the banner editor. */
export function storePagesAdminRoutes(
  role: "admin" | "supplier",
): RouteObject[] {
  return [
    {
      path: "store-pages",
      element: <StorePagesView key="pages" role={role} />,
    },
    { path: "banners", element: <StorePagesView key="banners" role="admin" banners /> },
  ];
}
