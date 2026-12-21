import type { RouteObject } from "react-router";
import { lazy } from "react";

const AccountingScreen = lazy(() =>
  import("../presentation/views/AccountingPageView").then((module) => ({ default: module.AccountingPageView })),
);

export const accountingRoutes = (role: "admin" | "supplier"): RouteObject[] => [
  { path: "accounting", element: <AccountingScreen role={role} /> },
];
