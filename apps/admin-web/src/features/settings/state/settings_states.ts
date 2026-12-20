import type { Failure } from "@shop/core/result/failure";
import type { StoreSettings } from "../data/model/responses/settings";

export type SettingsState =
  | { status: "loading" }
  | { status: "success"; settings: StoreSettings }
  | { status: "error"; failure: Failure };
