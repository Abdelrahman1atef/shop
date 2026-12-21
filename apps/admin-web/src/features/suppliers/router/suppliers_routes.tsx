import type { RouteObject } from "react-router";
import { SuppliersView } from "../presentation/views/SuppliersView";

export const suppliersRoutes: RouteObject[] = [
  { path: "suppliers", element: <SuppliersView role="admin" /> },
];
