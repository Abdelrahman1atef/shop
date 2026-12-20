import type { Failure } from "../../../core/result/failure";
import type { AccountingReport } from "../data/model/responses/accounting_report";

export type AccountingState =
  | { status: "loading" }
  | { status: "success"; report: AccountingReport }
  | { status: "error"; failure: Failure };
