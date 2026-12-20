import type { RouteObject } from "react-router";
import { HomePageView } from "../presentation/views/HomePageView";

export const homePageRoutes: RouteObject[] = [
  { path: "home", element: <HomePageView /> },
];
