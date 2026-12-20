import type { Failure } from "../../../core/result/failure";
import type { HomeHighlights } from "../data/model/responses/home_highlights";

export type HomeState =
  | { status: "loading" }
  | { status: "success"; highlights: HomeHighlights }
  | { status: "error"; failure: Failure };
