import type { RouteObject } from "react-router";
import { StorePageView } from "../presentation/views/StorePageView";
import { StorePagesView } from "../presentation/views/StorePagesView";

export const storePagesRoutes: RouteObject[] = [
  { path: "about", element: <StorePageView id="about" /> },
  { path: "privacy", element: <StorePageView id="privacy" /> },
];

/** Admin and supplier store page editor; `banners` swaps in the banner editor. */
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
