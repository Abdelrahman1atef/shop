import type { RouteObject } from "react-router";
import { StorePageView } from "../presentation/views/StorePageView";

export const storePagesRoutes: RouteObject[] = [
  { path: "about", element: <StorePageView id="about" /> },
  { path: "privacy", element: <StorePageView id="privacy" /> },
];
