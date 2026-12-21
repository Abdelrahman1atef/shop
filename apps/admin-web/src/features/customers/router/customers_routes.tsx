import type { RouteObject } from "react-router";
import { CustomersView } from "../presentation/views/CustomersView";

export const customersRoutes: RouteObject[] = [
  { path: "customers", element: <CustomersView /> },
];
