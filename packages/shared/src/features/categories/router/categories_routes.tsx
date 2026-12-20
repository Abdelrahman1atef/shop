import type { RouteObject } from "react-router";
import { CategoriesView } from "../presentation/views/CategoriesView";

export const categoriesRoutes = (role: "admin" | "supplier"): RouteObject[] => [
  { path: "categories", element: <CategoriesView role={role} /> },
];
