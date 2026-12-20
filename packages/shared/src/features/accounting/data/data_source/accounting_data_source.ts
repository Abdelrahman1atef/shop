import type {
  AccountingReport,
  AccountingScope,
} from "../model/responses/accounting_report";

export interface AccountingDataSource {
  report(scope: AccountingScope): AccountingReport;
}
