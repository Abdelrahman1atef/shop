import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { SettingsDataSource } from "../settings_data_source";
import type { StoreSettings } from "../../model/responses/settings";

export class SettingsLocalDataSource implements SettingsDataSource {
  constructor(private readonly shop: ShopRepository) {}

  read(): StoreSettings {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    return { ...result.value.settings, accent: result.value.accent };
  }
}
