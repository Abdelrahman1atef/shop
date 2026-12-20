import type { Preview } from "../model/responses/market_preview";

export type PreviewSnapshot = {
  data: Preview;
  raw: string | null;
  warning: string;
};

export interface MarketPreviewDataSource {
  read(): PreviewSnapshot;
  save(next: Preview, force: boolean, raw: string | null): PreviewSnapshot;
}
