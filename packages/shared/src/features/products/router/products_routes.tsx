import type { RouteObject } from "react-router";
import { lazy } from "react";
import { OverviewView } from "../presentation/views/OverviewView";

/**
 * The overview is the screen both staff apps open on, so it stays in the entry
 * chunk. Everything behind a navigation is downloaded when it is opened.
 */
const ProductsScreen = lazy(() =>
  import("../presentation/views/ProductsView").then((module) => ({ default: module.ProductsView })),
);

const PromotionsScreen = lazy(() =>
  import("../presentation/views/PromotionsView").then((module) => ({ default: module.PromotionsView })),
);

export const productsRoutes = (role: "admin" | "supplier"): RouteObject[] => [
  { index: true, element: <OverviewView role={role} /> },
  { path: "products", element: <ProductsScreen role={role} /> },
  { path: "packages", element: <PromotionsScreen role={role} /> },
];
