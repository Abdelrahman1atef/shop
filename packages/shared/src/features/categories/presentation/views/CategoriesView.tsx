import { useLocale } from "@shop/core/i18n";
import { WorkspaceTitle } from "../../../../presentation/widgets/WorkspaceTitle";
import type { Role } from "../../../../domain/shop";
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
