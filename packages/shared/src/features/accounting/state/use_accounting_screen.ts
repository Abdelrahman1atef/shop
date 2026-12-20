import { useEffect, useMemo } from "react";
import type { Role } from "../../../domain/shop";
import { useShop } from "../../../state/use_shop";
import { useAccountingRepository } from "../di/accounting_di";
import type { AccountingState } from "./accounting_states";
import { useAccountingStore } from "./accounting_store";
import { useSupplierSession } from "../../../state/supplier_session";

export function useAccountingScreen(role: Role): AccountingState {
  const repository = useAccountingRepository();
  const { shop } = useShop();
  const { start, end, stage, setScreen } = useAccountingStore();
  const supplier = useSupplierSession((state) => state.supplier);
  const screen = useMemo<AccountingState>(() => {
    const answer = repository.report({
      role,
      supplier,
      start: start || undefined,
      end: end || undefined,
      stage,
    });
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", report: answer.value }
      : { status: "error", failure: answer.error };
  }, [repository, shop, role, supplier, start, end, stage]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
