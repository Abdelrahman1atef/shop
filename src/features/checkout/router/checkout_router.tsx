import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

export function useCheckoutRouter() {
  const navigate = useNavigate();
  return {
    openCart: () => navigate(routeNames.customer.cart),
    openOrder: (id: string) =>
      navigate(routeNames.customer.order(id), { replace: true, state: { placed: id } }),
  };
}
