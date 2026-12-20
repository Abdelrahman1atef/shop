import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

/** Storefront paths in one place so features never import each other's router. */
export function useStorefrontNavigation() {
  const navigate = useNavigate();
  return {
    openHome: () => navigate(routeNames.customer.home),
    openScope: (scope: string) =>
      scope === "Home"
        ? navigate(routeNames.customer.home)
        : scope === "Search results"
          ? navigate(routeNames.customer.search)
          : navigate(routeNames.customer.collection(scope)),
    openProduct: (id: string, pack = false) =>
      navigate(routeNames.customer.product(id, pack)),
    openCart: () => navigate(routeNames.customer.cart),
    openCheckout: () => navigate(routeNames.customer.checkout),
    openOrders: () => navigate(routeNames.customer.orders),
    openOrder: (id: string, placed?: string) =>
      navigate(routeNames.customer.order(id), {
        replace: Boolean(placed),
        state: placed ? { placed } : undefined,
      }),
    openPage: (id: "about" | "privacy") =>
      navigate(id === "about" ? routeNames.customer.about : routeNames.customer.privacy),
  };
}
