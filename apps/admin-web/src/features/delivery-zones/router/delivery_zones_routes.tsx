import type { RouteObject } from "react-router";
import { lazy } from "react";

const DeliveryZonesScreen = lazy(() =>
  import("../presentation/views/DeliveryZonesPageView").then((module) => ({ default: module.DeliveryZonesPageView })),
);

export const deliveryZonesRoutes: RouteObject[] = [
  { path: "delivery-zones", element: <DeliveryZonesScreen /> },
];
