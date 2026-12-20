import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

export function useProductsRouter(role: "admin" | "supplier") {
  const navigate = useNavigate();
  const names = role === "admin" ? routeNames.admin : routeNames.supplier;
  return {
    openOverview: () => navigate(names.overview),
    openProducts: () => navigate(names.products),
    openPromotions: () => navigate(names.packages),
  };
}
