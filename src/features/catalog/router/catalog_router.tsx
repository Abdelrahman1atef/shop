import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";
import type { CatalogScope } from "../data/model/enums/collections";

/** Feature-scoped navigation helpers; no component builds a path by hand. */
export function useCatalogRouter() {
  const navigate = useNavigate();
  return {
    openScope: (scope: CatalogScope) =>
      scope === "Home"
        ? navigate(routeNames.customer.home)
        : scope === "Search results"
          ? navigate(routeNames.customer.search)
          : navigate(routeNames.customer.collection(scope)),
    openProduct: (id: string, pack = false) =>
      navigate(routeNames.customer.product(id, pack)),
  };
}
