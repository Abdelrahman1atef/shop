import type { StoreSettings } from "../model/responses/settings";

export interface SettingsDataSource {
  read(): StoreSettings;
}
