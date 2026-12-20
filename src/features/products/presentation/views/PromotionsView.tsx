import { useState } from "react";
import { useLocale } from "../../../../core/i18n";
import { WorkspaceTitle } from "../../../../shared/presentation/widgets/WorkspaceTitle";
import { useShop } from "../../../../shared/state/use_shop";
import type { Product, Role } from "../../../../shared/domain/shop";
import { PromotionsSection } from "../sections/PromotionsSection";
import { ProductEditorView } from "./ProductEditorView";

export function PromotionsView({ role }: { role: Role }) {
  const { t } = useLocale();
  const { shop, clear, error } = useShop();
  const [edit, open] = useState<Product | "new" | null>(null);
  const paused = role !== "admin" && !shop.settings.submissions;
  const close = () => {
    open(null);
    if (error) clear();
  };
  return (
    <>
      <WorkspaceTitle title={t("Packages & offers")} />
      {paused && (
        <div className="warning">{t("Supplier submissions are paused.")}</div>
      )}
      <PromotionsSection role={role} edit={open} />
      {edit && (
        <ProductEditorView
          pricing
          product={edit === "new" ? undefined : edit}
          role={role}
          close={close}
          onCreated={() => open(null)}
        />
      )}
    </>
  );
}
