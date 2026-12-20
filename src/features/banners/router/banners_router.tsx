import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

export function useBannersRouter() {
  const navigate = useNavigate();
  return { openBanners: () => navigate(routeNames.admin.banners) };
}
