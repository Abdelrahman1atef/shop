import type { HomeHighlights } from "../model/responses/home_highlights";

export interface HomeDataSource {
  highlights(): HomeHighlights;
}
