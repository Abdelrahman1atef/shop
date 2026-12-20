import { keyOf, type Choice } from "../data/model/responses/market_preview";
import { market } from "../state/market_preview_store";

export function useMarketPreviewRouter() {
  return {
    choice: (choice: Choice) => market + "/item/" + keyOf(choice),
    page: (page: string) => market + "/" + page,
  };
}
