import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import type { LanguageCode, PageId } from "../../../../../shared/domain/content";
import type { StorePagesDataSource } from "../store_pages_data_source";
import type { StorePage } from "../../model/responses/store_page";

export class StorePagesLocalDataSource implements StorePagesDataSource {
  constructor(private readonly shop: ShopRepository) {}

  page(id: PageId, language: LanguageCode): StorePage | undefined {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    const copy = result.value.pages[id]?.[language];
    return copy ? { id, language, copy } : undefined;
  }
}
