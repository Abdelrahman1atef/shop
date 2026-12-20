import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { AccountingDataSource } from "../data_source/accounting_data_source";
import type {
  AccountingReport,
  AccountingScope,
} from "../model/responses/accounting_report";
import type { AccountingRepository } from "./accounting_repository";

export class AccountingRepositoryImpl implements AccountingRepository {
  constructor(private readonly source: AccountingDataSource) {}

  report(scope: AccountingScope): MaybeAsyncResult<AccountingReport> {
    try {
      return ok(this.source.report(scope));
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
