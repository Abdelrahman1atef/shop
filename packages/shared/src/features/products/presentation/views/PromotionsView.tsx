import { useState } from "react";
import { Boxes, Plus } from "lucide-react";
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
  // A package is one product sold in packs, so it is authored in the product editor; this
  // screen only decides that the editor opens with the pack fields already on. A bundle is
  // its own record and keeps its own editor.
  const [edit, open] = useState<Product | "new" | "package" | null>(null);
  const [set, editSet] = useState<Bundle | "new" | null>(null);
  const [removing, setRemoving] = useState<Bundle | null>(null);
  const paused = role !== "admin" && !shop.settings.submissions;
  const close = () => {
    open(null);
    if (error) clear();
  };
  return (
    <>
      <WorkspaceTitle title={t("Packages & offers")}>
        <div className="inline">
          <button
            className="primary"
            disabled={paused}
            onClick={() => open("package")}
          >
            <Plus size={18} />
            {t("New package")}
          </button>
          <button className="secondary" onClick={() => editSet("new")}>
            <Boxes size={18} />
            {t("New bundle")}
          </button>
        </div>
      </WorkspaceTitle>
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
          // Editing an existing row is a pricing edit; a new package is a full listing.
          pricing={edit !== "package" && edit !== "new"}
          packageMode={edit === "package"}
          product={edit === "new" || edit === "package" ? undefined : edit}
          role={role}
          close={close}
          onCreated={() => open(null)}
        />
      )}
    </>
  );
}
