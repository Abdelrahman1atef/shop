import type { RouteObject } from "react-router";
import { DeliveryZonesPageView } from "../presentation/views/DeliveryZonesPageView";

export const deliveryZonesRoutes: RouteObject[] = [
  { path: "delivery-zones", element: <DeliveryZonesPageView /> },
];
