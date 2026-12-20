import { useLocale } from "@shop/core/i18n";
import { WorkspaceTitle } from "../../../../presentation/widgets/WorkspaceTitle";
import type { Role } from "../../../../domain/shop";
import { AccountingView } from "./AccountingView";

export function AccountingPageView({ role }: { role: Role }) {
  const { t } = useLocale();
  return (
    <>
      <WorkspaceTitle title={t("Accounting")} />
      <AccountingView role={role} />
    </>
  );
}
