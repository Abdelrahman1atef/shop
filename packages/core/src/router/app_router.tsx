import { createHashRouter, RouterProvider, type RouteObject } from "react-router";

/**
 * The three apps keep the documented hash URLs (`/#/cart`), so routing is a
 * hash router: the same links work from any static host without a rewrite.
 */
/**
 * Legacy links from the single-page version wrote the hash without a leading slash
 * (`#Wishlist`, `#Instruments`, `#search`). React Router's hash history expects `#/`, so
 * those deep links are rewritten before the router reads them and land on the same screen.
 */
function normalizeLegacyHash() {
  if (typeof window === "undefined") return;
  const { hash } = window.location;
  if (!hash || hash.startsWith("#/") || hash === "#") return;
  const path = hash.slice(1);
  window.history.replaceState(
    window.history.state,
    "",
    `${window.location.pathname}${window.location.search}#/${path}`,
  );
}

export function createAppRouter(routes: RouteObject[]) {
  normalizeLegacyHash();
  return createHashRouter(routes);
}

export function AppRouter({ routes }: { routes: RouteObject[] }) {
  return <RouterProvider router={createAppRouter(routes)} />;
}
