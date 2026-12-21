import type { RouteObject } from "react-router";
import { lazy } from "react";

const CategoriesScreen = lazy(() =>
  import("../presentation/views/CategoriesView").then((module) => ({ default: module.CategoriesView })),
);

export const categoriesRoutes = (role: "admin" | "supplier"): RouteObject[] => [
  { path: "categories", element: <CategoriesScreen role={role} /> },
];
