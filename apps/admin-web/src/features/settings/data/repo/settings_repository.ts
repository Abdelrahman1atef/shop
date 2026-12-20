import type { MaybeAsyncResult } from "@shop/core/result/result";
import type { StoreSettings } from "../model/responses/settings";

export interface SettingsRepository {
  read(): MaybeAsyncResult<StoreSettings>;
}
