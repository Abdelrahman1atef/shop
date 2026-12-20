import type { MaybeAsyncResult } from "@shop/core/result/result";
import type { LanguageCode, PageId } from "../../../../domain/content";
import type { StorePage } from "../model/responses/store_page";

export interface StorePagesRepository {
  page(id: PageId, language: LanguageCode): MaybeAsyncResult<StorePage | undefined>;
}
