import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

/** Banner and category targets are collection names or category ids. */
export function useHomeRouter() {
  const navigate = useNavigate();
  return {
    openScope: (target: string) =>
      target === "Home"
        ? navigate(routeNames.customer.home)
        : navigate(routeNames.customer.collection(target)),
  };
}
