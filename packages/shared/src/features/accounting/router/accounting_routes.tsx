import type { RouteObject } from "react-router";
import { AccountingPageView } from "../presentation/views/AccountingPageView";

export const accountingRoutes = (role: "admin" | "supplier"): RouteObject[] => [
  { path: "accounting", element: <AccountingPageView role={role} /> },
];
