import type { RouteObject } from "react-router";
import { lazy } from "react";

const HomePageScreen = lazy(() =>
  import("../presentation/views/HomePageView").then((module) => ({ default: module.HomePageView })),
);

export const homePageRoutes: RouteObject[] = [
  { path: "home", element: <HomePageScreen /> },
];
