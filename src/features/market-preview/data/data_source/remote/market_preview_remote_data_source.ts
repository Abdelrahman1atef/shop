import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { Preview } from "../../model/responses/market_preview";
import type {
  MarketPreviewDataSource,
  PreviewSnapshot,
} from "../market_preview_data_source";
import { marketPreviewEndpoints } from "./endpoints";

/** Network implementation; the local sample store is the active one. */
export class MarketPreviewRemoteDataSource implements MarketPreviewDataSource {
  constructor(private readonly api: ApiConsumer) {}

  read(): PreviewSnapshot {
    void this.api.get(marketPreviewEndpoints.preview, z.unknown());
    throw new Error("Marketplace preview API is not configured in this build.");
  }

  save(next: Preview): PreviewSnapshot {
    void next;
    throw new Error("Marketplace preview API is not configured in this build.");
  }
}
