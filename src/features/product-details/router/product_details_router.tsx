import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

export function useProductDetailsRouter() {
  const navigate = useNavigate();
  return {
    openProduct: (id: string, pack = false) =>
      navigate(routeNames.customer.product(id, pack)),
    openCollection: (name: string) =>
      navigate(routeNames.customer.collection(name)),
  };
}
