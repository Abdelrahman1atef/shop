import type { MaybeAsyncResult } from "../../../../core/result/result";
import type { Preview } from "../model/responses/market_preview";
import type { PreviewSnapshot } from "../data_source/market_preview_data_source";

export interface MarketPreviewRepository {
  read(): MaybeAsyncResult<PreviewSnapshot>;
  save(next: Preview, force: boolean, raw: string | null): MaybeAsyncResult<PreviewSnapshot>;
}
