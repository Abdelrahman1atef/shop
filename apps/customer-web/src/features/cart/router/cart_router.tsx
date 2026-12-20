import { useNavigate } from "react-router";
import { routeNames } from "@shop/core/router/route_names";

export function useCartRouter() {
  const navigate = useNavigate();
  return {
    openCart: () => navigate(routeNames.customer.cart),
    openCheckout: () => navigate(routeNames.customer.checkout),
    openCollection: (name: string) =>
      navigate(routeNames.customer.collection(name)),
  };
}
