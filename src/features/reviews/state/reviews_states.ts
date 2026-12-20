import type { Failure } from "../../../core/result/failure";
import type { StoreProposal } from "../data/model/responses/reviews";

export type ReviewsState =
  | { status: "loading" }
  | { status: "success"; proposals: StoreProposal[] }
  | { status: "error"; failure: Failure };
