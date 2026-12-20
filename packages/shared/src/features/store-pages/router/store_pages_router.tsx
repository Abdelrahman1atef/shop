import { useNavigate } from "react-router";
import { routeNames } from "@shop/core/router/route_names";
import type { PageId } from "../../../domain/content";

export function useStorePagesRouter() {
  const navigate = useNavigate();
  return {
    openPage: (id: PageId) =>
      navigate(id === "about" ? routeNames.customer.about : routeNames.customer.privacy),
  };
}
