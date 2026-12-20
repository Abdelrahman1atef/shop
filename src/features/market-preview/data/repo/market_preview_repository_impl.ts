import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { Preview } from "../model/responses/market_preview";
import type { PreviewSnapshot } from "../data_source/market_preview_data_source";
import type { MarketPreviewDataSource } from "../data_source/market_preview_data_source";
import type { MarketPreviewRepository } from "./market_preview_repository";

export class MarketPreviewRepositoryImpl implements MarketPreviewRepository {
  constructor(private readonly source: MarketPreviewDataSource) {}

  read(): MaybeAsyncResult<PreviewSnapshot> {
    try {
      return ok(this.source.read());
    } catch (error) {
      return err(toFailure(error));
    }
  }

  save(next: Preview, force: boolean, raw: string | null): MaybeAsyncResult<PreviewSnapshot> {
    try {
      return ok(this.source.save(next, force, raw));
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
