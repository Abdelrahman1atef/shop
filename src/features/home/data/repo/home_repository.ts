import type { MaybeAsyncResult } from "../../../../core/result/result";
import type { HomeHighlights } from "../model/responses/home_highlights";

export interface HomeRepository {
  highlights(): MaybeAsyncResult<HomeHighlights>;
}
