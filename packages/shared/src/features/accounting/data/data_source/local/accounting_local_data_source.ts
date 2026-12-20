import type { ShopRepository } from "../../../../../data/repo/shop_repository";
import { salesReport, supplierReport } from "../../../../../domain/sales";
import { activeSupplierId } from "../../../../../domain/suppliers";
import type { AccountingDataSource } from "../accounting_data_source";
import type {
  AccountingReport,
  AccountingScope,
} from "../../model/responses/accounting_report";

export class AccountingLocalDataSource implements AccountingDataSource {
  constructor(private readonly shop: ShopRepository) {}

  report({ role, supplier, start, end, stage }: AccountingScope): AccountingReport {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    // The admin reads the whole marketplace; a supplier reads only its own lines.
    return role === "admin"
      ? salesReport(result.value, role, { start, end, stage })
      : supplierReport(result.value, supplier ?? activeSupplierId, {
          start,
          end,
          stage,
        });
  }
}
