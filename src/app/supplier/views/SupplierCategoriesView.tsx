import { useLocale } from "../../../core/i18n";
import { WorkspaceTitle } from "../../../shared/presentation/widgets/WorkspaceTitle";
import { useShop } from "../../../shared/state/use_shop";
import { CategoryManagerView } from "../../../features/categories/presentation/views/CategoryManagerView";
import { ChangeQueueSection } from "../../../features/reviews/presentation/sections/ChangeQueueSection";

/** Supplier categories: editor plus the review feedback queue. */
export function SupplierCategoriesView() {
  const { t } = useLocale();
  const { shop } = useShop();
  const paused = !shop.settings.submissions;
  return (
    <>
      <WorkspaceTitle title={t("Categories")} />
      <div className={paused ? "warning" : "info"}>
        {t(
          paused
            ? "Supplier submissions are paused."
            : shop.settings.review
              ? "Changes appear in the store after admin approval."
              : "New submissions publish immediately.",
        )}
      </div>
      <CategoryManagerView role="supplier" />
      <ChangeQueueSection role="supplier" kind="category" />
    </>
  );
}
