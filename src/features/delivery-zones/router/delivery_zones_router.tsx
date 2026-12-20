import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

export function useDeliveryZonesRouter() {
  const navigate = useNavigate();
  return { openZones: () => navigate(routeNames.admin.deliveryZones) };
}
