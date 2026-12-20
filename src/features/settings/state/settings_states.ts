import type { Failure } from "../../../core/result/failure";
import type { StoreSettings } from "../data/model/responses/settings";

export type SettingsState =
  | { status: "loading" }
  | { status: "success"; settings: StoreSettings }
  | { status: "error"; failure: Failure };
