import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { LanguageCode, PageId } from "../../../../../shared/domain/content";
import type { StorePagesDataSource } from "../store_pages_data_source";
import type { StorePage } from "../../model/responses/store_page";
import { storePagesEndpoints } from "./endpoints";

/** Network implementation; the local sample content is active today. */
export class StorePagesRemoteDataSource implements StorePagesDataSource {
  constructor(private readonly api: ApiConsumer) {}

  page(id: PageId, language: LanguageCode): StorePage | undefined {
    void this.api.get(storePagesEndpoints.page(id, language), z.unknown());
    return undefined;
  }
}
