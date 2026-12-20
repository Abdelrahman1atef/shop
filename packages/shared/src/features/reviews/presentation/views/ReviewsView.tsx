import type { ReactNode } from "react";
import { useLocale } from "@shop/core/i18n";
import { WorkspaceTitle } from "../../../../presentation/widgets/WorkspaceTitle";
import { useShop } from "../../../../state/use_shop";
import type { Role } from "../../../../domain/shop";
import { ChangeQueueSection } from "../sections/ChangeQueueSection";

/**
 * One review screen for both staff apps. The products-waiting list is passed in by the app's
 * router, so this feature never imports the products feature and the two staff apps share a
 * single implementation instead of two copies.
 */
export function ReviewsView({
  role,
  productsSection,
}: {
  role: Role;
  /** Rendered with the pause rule already decided, so the section cannot get it wrong. */
  productsSection: (paused: boolean) => ReactNode;
}) {
  const { t } = useLocale();
  const { shop } = useShop();
  const paused = role !== "admin" && !shop.settings.submissions;
  const mine = (owner: string) => role === "admin" || owner === role;
  const pending = shop.products.filter(
    (product) => product.status === "Pending" && mine(product.owner),
  ).length;
  return (
    <>
      <WorkspaceTitle title={t("Reviews")} />
      <ChangeQueueSection role={role} />
      <h2>{t("Product reviews")}</h2>
      {pending === 0 ? (
        <p className="empty">{t("No products waiting for review.")}</p>
      ) : (
        productsSection(paused)
      )}
    </>
  );
}
