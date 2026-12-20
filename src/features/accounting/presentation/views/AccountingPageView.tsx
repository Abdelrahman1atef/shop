import { useLocale } from "../../../../core/i18n";
import { WorkspaceTitle } from "../../../../shared/presentation/widgets/WorkspaceTitle";
import type { Role } from "../../../../shared/domain/shop";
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
