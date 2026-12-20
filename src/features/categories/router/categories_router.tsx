import { useNavigate } from "react-router";
import { routeNames } from "../../../core/router/route_names";

export function useCategoriesRouter() {
  const navigate = useNavigate();
  return { openCategories: () => navigate(routeNames.admin.categories) };
}
