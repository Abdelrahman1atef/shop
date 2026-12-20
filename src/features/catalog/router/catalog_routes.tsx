import type { RouteObject } from "react-router";
import { CatalogView } from "../presentation/views/CatalogView";

export const catalogRoutes: RouteObject[] = [
  { path: "search", element: <CatalogView scope="Search results" /> },
  { path: ":collection", element: <CatalogView /> },
];
