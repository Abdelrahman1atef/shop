import type { RouteObject } from "react-router";
import { OverviewView } from "../presentation/views/OverviewView";
import { ProductsView } from "../presentation/views/ProductsView";
import { PromotionsView } from "../presentation/views/PromotionsView";

export const productsRoutes = (role: "admin" | "supplier"): RouteObject[] => [
  { index: true, element: <OverviewView role={role} /> },
  { path: "products", element: <ProductsView role={role} /> },
  { path: "packages", element: <PromotionsView role={role} /> },
];
