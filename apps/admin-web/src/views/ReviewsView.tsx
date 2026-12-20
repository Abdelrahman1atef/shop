import { useLocale } from "@shop/core/i18n";
import { WorkspaceTitle } from "@shop/shared/presentation/widgets/WorkspaceTitle";
import { useShop } from "@shop/shared/state/use_shop";
import type { Role } from "@shop/shared/domain/shop";
import { ChangeQueueSection } from "@shop/shared/features/reviews/presentation/sections/ChangeQueueSection";
import { ProductListSection } from "@shop/shared/features/products/presentation/sections/ProductListSection";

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
