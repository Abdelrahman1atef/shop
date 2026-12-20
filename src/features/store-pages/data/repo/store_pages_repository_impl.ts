import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { LanguageCode, PageId } from "../../../../shared/domain/content";
import type { StorePagesDataSource } from "../data_source/store_pages_data_source";
import type { StorePage } from "../model/responses/store_page";
import type { StorePagesRepository } from "./store_pages_repository";

export class StorePagesRepositoryImpl implements StorePagesRepository {
  constructor(private readonly source: StorePagesDataSource) {}

  page(id: PageId, language: LanguageCode): MaybeAsyncResult<StorePage | undefined> {
    try {
      return ok(this.source.page(id, language));
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
