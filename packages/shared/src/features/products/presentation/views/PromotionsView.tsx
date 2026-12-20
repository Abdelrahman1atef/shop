import { useState } from "react";
import { useLocale } from "@shop/core/i18n";
import { WorkspaceTitle } from "../../../../presentation/widgets/WorkspaceTitle";
import { useShop } from "../../../../state/use_shop";
import type { Product, Role } from "../../../../domain/shop";
import { PromotionsSection } from "../sections/PromotionsSection";
import { ProductEditorView } from "./ProductEditorView";
import { BundlesSection, DeleteBundleDialog } from "../sections/BundlesSection";
import { BundleEditorView } from "./BundleEditorView";
import type { Bundle } from "../../../../domain/bundles";

export function PromotionsView({ role }: { role: Role }) {
  const { t } = useLocale();
  const { shop, clear, error, send } = useShop();
  const [edit, open] = useState<Product | "new" | null>(null);
  const [set, editSet] = useState<Bundle | "new" | null>(null);
  const [removing, setRemoving] = useState<Bundle | null>(null);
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
      <BundlesSection role={role} edit={editSet} remove={setRemoving} />
      {set && (
        <BundleEditorView
          bundle={set === "new" ? undefined : set}
          role={role}
          close={() => editSet(null)}
        />
      )}
      {removing && (
        <DeleteBundleDialog
          close={() => setRemoving(null)}
          confirm={() => {
            send(
              { type: "bundle", role, bundle: removing, remove: true },
              "Bundle deleted",
            );
            setRemoving(null);
          }}
        />
      )}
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
