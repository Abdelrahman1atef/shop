import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { AccountingDataSource } from "../accounting_data_source";
import type {
  AccountingReport,
  AccountingScope,
} from "../../model/responses/accounting_report";
import { accountingEndpoints } from "./endpoints";

/** Network implementation; the local report is the active datasource. */
export class AccountingRemoteDataSource implements AccountingDataSource {
  constructor(private readonly api: ApiConsumer) {}

  report(scope: AccountingScope): AccountingReport {
    void this.api.get(accountingEndpoints.report, z.unknown(), {
      headers: { "X-Report-Scope": JSON.stringify(scope) },
    });
    throw new Error("Accounting API is not configured in this build.");
  }
}
