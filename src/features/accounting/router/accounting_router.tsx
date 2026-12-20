import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

export function useAccountingRouter() {
  const navigate = useNavigate();
  return { openAccounting: () => navigate(routeNames.admin.accounting) };
}
