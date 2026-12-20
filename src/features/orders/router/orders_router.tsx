import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

export function useOrdersRouter() {
  const navigate = useNavigate();
  return {
    openOrders: () => navigate(routeNames.customer.orders),
    openOrder: (id: string) => navigate(routeNames.customer.order(id)),
  };
}
