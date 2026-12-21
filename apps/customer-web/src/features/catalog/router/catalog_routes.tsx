import type { RouteObject } from "react-router";
import { lazy } from "react";

/** Search results are their own chunk: a shopper who never searches does not download them. */
const CatalogScreen = lazy(() =>
  import("../presentation/views/CatalogView").then((module) => ({ default: module.CatalogView })),
);

export const catalogRoutes: RouteObject[] = [
  { path: "search", element: <CatalogScreen scope="Search results" /> },
];
