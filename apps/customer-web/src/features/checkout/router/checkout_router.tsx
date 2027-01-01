import { useNavigate } from "react-router";
import { routeNames } from "@shop/core/router/route_names";

export function useCheckoutRouter() {
  const navigate = useNavigate();
  return {
    openCart: () => navigate(routeNames.customer.cart),
    openOrders: () => navigate(routeNames.customer.orders),
    openOrder: (id: string) =>
      navigate(routeNames.customer.order(id), { replace: true, state: { placed: id } }),
  };
}
