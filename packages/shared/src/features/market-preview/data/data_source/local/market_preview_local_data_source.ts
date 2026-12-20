import {
  previewSchema,
  samplePreview,
  type Preview,
} from "../../model/responses/market_preview";
import { previewStorageKey } from "../../model/enums/preview_storage";
import type {
  MarketPreviewDataSource,
  PreviewSnapshot,
} from "../market_preview_data_source";

/** The preview keeps its own local sample data, separate from the demo store. */
export class MarketPreviewLocalDataSource implements MarketPreviewDataSource {
  read(): PreviewSnapshot {
    try {
      const raw = localStorage.getItem(previewStorageKey);
      return {
        data: raw ? previewSchema.parse(JSON.parse(raw)) : samplePreview(),
        raw,
        warning: "",
      };
    } catch {
      return {
        data: samplePreview(),
        raw: null,
        warning: "Preview unavailable. Reset the samples or retry.",
      };
    }
  }

  save(next: Preview, force: boolean, raw: string | null): PreviewSnapshot {
    if (!force && localStorage.getItem(previewStorageKey) !== raw) {
      throw new Error("Preview changed. Review the latest details.");
    }
    const serialized = JSON.stringify(previewSchema.parse(next));
    localStorage.setItem(previewStorageKey, serialized);
    return { data: next, raw: serialized, warning: "" };
  }
}
