import { useLocale } from "../../../core/i18n";
import { WorkspaceTitle } from "../../../shared/presentation/widgets/WorkspaceTitle";
import { useShop } from "../../../shared/state/use_shop";
import { StorePagesView } from "../../../features/store-pages/presentation/views/StorePagesView";
import { ChangeQueueSection } from "../../../features/reviews/presentation/sections/ChangeQueueSection";

/** Supplier store pages: editor plus the review feedback queue. */
export function SupplierStorePagesView() {
  const { t } = useLocale();
  const { shop } = useShop();
  const paused = !shop.settings.submissions;
  return (
    <>
      <WorkspaceTitle title={t("Store pages")} />
      <div className={paused ? "warning" : "info"}>
        {t(
          paused
            ? "Supplier submissions are paused."
            : shop.settings.review
              ? "Changes appear in the store after admin approval."
              : "New submissions publish immediately.",
        )}
      </div>
      <StorePagesView key="pages" role="supplier" />
      <ChangeQueueSection role="supplier" kind="page" />
    </>
  );
}
