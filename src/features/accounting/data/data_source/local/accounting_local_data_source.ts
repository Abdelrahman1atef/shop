import type { ShopRepository } from "../../../../../shared/data/repo/shop_repository";
import { salesReport } from "../../../../../shared/domain/sales";
import type { AccountingDataSource } from "../accounting_data_source";
import type {
  AccountingReport,
  AccountingScope,
} from "../../model/responses/accounting_report";

export class AccountingLocalDataSource implements AccountingDataSource {
  constructor(private readonly shop: ShopRepository) {}

  report({ role, start, end, stage }: AccountingScope): AccountingReport {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    return salesReport(result.value, role, { start, end, stage });
  }
}
