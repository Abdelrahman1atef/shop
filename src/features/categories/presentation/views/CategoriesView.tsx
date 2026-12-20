import { useLocale } from "../../../../core/i18n";
import { WorkspaceTitle } from "../../../../shared/presentation/widgets/WorkspaceTitle";
import type { Role } from "../../../../shared/domain/shop";
import { CategoryManagerView } from "./CategoryManagerView";

export function CategoriesView({ role }: { role: Role }) {
  const { t } = useLocale();
  return (
    <>
      <WorkspaceTitle title={t("Categories")} />
      <CategoryManagerView role={role} />
    </>
  );
}
