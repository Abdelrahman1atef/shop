import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

export function useSettingsRouter() {
  const navigate = useNavigate();
  return { openSettings: () => navigate(routeNames.admin.settings) };
}
