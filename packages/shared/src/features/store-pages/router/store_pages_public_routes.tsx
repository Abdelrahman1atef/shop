import type { RouteObject } from "react-router";
import { lazy } from "react";

/** Customer-facing pages. The storefront imports this file and nothing else from the feature. */
const StorePageScreen = lazy(() =>
  import("../presentation/views/StorePageView").then((module) => ({ default: module.StorePageView })),
);

export const storePagesRoutes: RouteObject[] = [
  { path: "about", element: <StorePageScreen id="about" /> },
  { path: "privacy", element: <StorePageScreen id="privacy" /> },
  { path: "returns", element: <StorePageScreen id="returns" /> },
  { path: "delivery", element: <StorePageScreen id="delivery" /> },
];
