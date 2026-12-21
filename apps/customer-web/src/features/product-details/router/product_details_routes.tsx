import type { RouteObject } from "react-router";
import { lazy } from "react";

/** The product page carries its gallery and its own data work, so it is its own chunk. */
const ProductScreen = lazy(() =>
  import("../presentation/views/ProductDetailsView").then((module) => ({ default: module.ProductDetailsView })),
);

export const productDetailsRoutes: RouteObject[] = [
  { path: "product/:id", element: <ProductScreen /> },
  { path: "product/:id/:format", element: <ProductScreen /> },
];
