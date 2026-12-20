import type { MaybeAsyncResult } from "../../../../core/result/result";
import type {
  AccountingReport,
  AccountingScope,
} from "../model/responses/accounting_report";

export interface AccountingRepository {
  report(scope: AccountingScope): MaybeAsyncResult<AccountingReport>;
}
