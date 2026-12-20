import { market } from "../state/market_preview_store";

/** The preview keeps its own hash namespace inside each app. */
export const marketPreviewPath = market;

export function isMarketPreview(hash: string) {
  return hash === market || hash.startsWith(market + "/");
}
