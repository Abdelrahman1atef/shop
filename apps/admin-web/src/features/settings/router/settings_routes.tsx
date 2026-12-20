import type { RouteObject } from "react-router";
import { SettingsView } from "../presentation/views/SettingsView";

export const settingsRoutes: RouteObject[] = [
  { path: "settings", element: <SettingsView /> },
];
