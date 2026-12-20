import { useLocale } from "../../../core/i18n";
import { WorkspaceTitle } from "../../../shared/presentation/widgets/WorkspaceTitle";
import { useShop } from "../../../shared/state/use_shop";
import type { Role } from "../../../shared/domain/shop";
import { ChangeQueueSection } from "../../../features/reviews/presentation/sections/ChangeQueueSection";
import { ProductListSection } from "../../../features/products/presentation/sections/ProductListSection";

/** Reviews combines the change queue with the products waiting for approval. */
export function ReviewsView({ role }: { role: Role }) {
  const { t } = useLocale();
  const { shop } = useShop();
  const paused = role !== "admin" && !shop.settings.submissions;
  return (
    <>
      <WorkspaceTitle title={t("Reviews")} />
      <ChangeQueueSection role={role} />
      <h2>{t("Product reviews")}</h2>
      <ProductListSection
        role={role}
        paused={paused}
        fixedStatus="Pending"
        onEdit={() => undefined}
        onReject={() => undefined}
      />
    </>
  );
}
