import type { LanguageCode, PageId } from "../../../../domain/content";
import type { StorePage } from "../model/responses/store_page";

export interface StorePagesDataSource {
  page(id: PageId, language: LanguageCode): StorePage | undefined;
}
