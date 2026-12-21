import type { RouteObject } from "react-router";
import { StorePageView } from "../presentation/views/StorePageView";

/** Customer-facing pages. The storefront imports this file and nothing else from the feature. */
export const storePagesRoutes: RouteObject[] = [
  { path: "about", element: <StorePageView id="about" /> },
  { path: "privacy", element: <StorePageView id="privacy" /> },
  { path: "returns", element: <StorePageView id="returns" /> },
  { path: "delivery", element: <StorePageView id="delivery" /> },
];
