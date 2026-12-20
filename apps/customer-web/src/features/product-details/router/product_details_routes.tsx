import type { RouteObject } from "react-router";
import { ProductDetailsView } from "../presentation/views/ProductDetailsView";

export const productDetailsRoutes: RouteObject[] = [
  { path: "product/:id", element: <ProductDetailsView /> },
  { path: "product/:id/:format", element: <ProductDetailsView /> },
];
