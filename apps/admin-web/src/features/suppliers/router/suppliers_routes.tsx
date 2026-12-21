import type { RouteObject } from "react-router";
import { lazy } from "react";

const SuppliersScreen = lazy(() =>
  import("../presentation/views/SuppliersView").then((module) => ({ default: module.SuppliersView })),
);

export const suppliersRoutes: RouteObject[] = [
  { path: "suppliers", element: <SuppliersScreen role="admin" /> },
];
