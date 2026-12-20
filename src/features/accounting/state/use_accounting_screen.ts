import { useEffect, useMemo } from "react";
import type { Role } from "../../../shared/domain/shop";
import { useShop } from "../../../shared/state/use_shop";
import { useAccountingRepository } from "../di/accounting_di";
import type { AccountingState } from "./accounting_states";
import { useAccountingStore } from "./accounting_store";

export function useAccountingScreen(role: Role): AccountingState {
  const repository = useAccountingRepository();
  const { shop } = useShop();
  const { start, end, stage, setScreen } = useAccountingStore();
  const screen = useMemo<AccountingState>(() => {
    const answer = repository.report({ role, start: start || undefined, end: end || undefined, stage });
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", report: answer.value }
      : { status: "error", failure: answer.error };
  }, [repository, shop, role, start, end, stage]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
