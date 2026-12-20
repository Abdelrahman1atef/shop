import { useLocale } from "@shop/core/i18n";
import { WorkspaceTitle } from "@shop/shared/presentation/widgets/WorkspaceTitle";
import { useShop } from "@shop/shared/state/use_shop";
import { StorePagesView } from "@shop/shared/features/store-pages/presentation/views/StorePagesView";
import { ChangeQueueSection } from "@shop/shared/features/reviews/presentation/sections/ChangeQueueSection";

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
