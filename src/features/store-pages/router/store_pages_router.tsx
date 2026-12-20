import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";
import type { PageId } from "../../../shared/domain/content";

export function useStorePagesRouter() {
  const navigate = useNavigate();
  return {
    openPage: (id: PageId) =>
      navigate(id === "about" ? routeNames.customer.about : routeNames.customer.privacy),
  };
}
