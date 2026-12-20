import { useNavigate } from "react-router";
import { routeNames } from "@shop/core/router/route_names";

export function useAccountingRouter() {
  const navigate = useNavigate();
  return { openAccounting: () => navigate(routeNames.admin.accounting) };
}
