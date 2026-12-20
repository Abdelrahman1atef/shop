import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { SettingsDataSource } from "../data_source/settings_data_source";
import type { StoreSettings } from "../model/responses/settings";
import type { SettingsRepository } from "./settings_repository";

export class SettingsRepositoryImpl implements SettingsRepository {
  constructor(private readonly source: SettingsDataSource) {}

  read(): MaybeAsyncResult<StoreSettings> {
    try {
      return ok(this.source.read());
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
