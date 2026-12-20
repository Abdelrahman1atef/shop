import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { SettingsDataSource } from "../settings_data_source";
import type { StoreSettings } from "../../model/responses/settings";
import { settingsEndpoints } from "./endpoints";

/** Network implementation; the local store settings are active today. */
export class SettingsRemoteDataSource implements SettingsDataSource {
  constructor(private readonly api: ApiConsumer) {}

  read(): StoreSettings {
    void this.api.get(settingsEndpoints.store, z.unknown());
    throw new Error("Settings API is not configured in this build.");
  }
}
