import type { RouteObject } from "react-router";
import { lazy } from "react";

const CustomersScreen = lazy(() =>
  import("../presentation/views/CustomersView").then((module) => ({ default: module.CustomersView })),
);

export const customersRoutes: RouteObject[] = [
  { path: "customers", element: <CustomersScreen /> },
];
