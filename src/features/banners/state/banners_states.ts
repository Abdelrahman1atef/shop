import type { Failure } from "../../../core/result/failure";
import type { Banner } from "../../../shared/domain/shop";

export type BannersState =
  | { status: "loading" }
  | { status: "success"; banners: Banner[] }
  | { status: "error"; failure: Failure };
