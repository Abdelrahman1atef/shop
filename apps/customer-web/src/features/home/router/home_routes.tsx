import type { RouteObject } from "react-router";
import { HomeView } from "../presentation/views/HomeView";

export const homeRoutes: RouteObject[] = [{ index: true, element: <HomeView /> }];
