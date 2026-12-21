import type { RouteObject } from "react-router";
import { lazy } from "react";

const SettingsScreen = lazy(() =>
  import("../presentation/views/SettingsView").then((module) => ({ default: module.SettingsView })),
);

export const settingsRoutes: RouteObject[] = [
  { path: "settings", element: <SettingsScreen /> },
];
