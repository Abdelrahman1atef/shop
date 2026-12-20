import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { WorkspaceTitle } from "../../../../presentation/widgets/WorkspaceTitle";
import { useShop } from "../../../../state/use_shop";
import type { Product, Role } from "../../../../domain/shop";
import { ProductListSection } from "../sections/ProductListSection";
import { useProductsStore } from "../../state/products_store";
import { RejectProductDialog } from "../sections/RejectProductDialog";
import { ProductEditorView } from "./ProductEditorView";

export function ProductsView({ role }: { role: Role }) {
  const { t } = useLocale();
  const { shop, clear, error } = useShop();
  const { setOwner, setStatus, setQuery } = useProductsStore();
  const [edit, open] = useState<Product | "new" | null>(null);
  const [reject, review] = useState<Product | null>(null);
  const paused = role !== "admin" && !shop.settings.submissions;
  // Read the flag once, outside the effect's dependencies: depending on it made the effect run
  // again after clearing it, which took the reset branch and wiped the overview card's filter.
  useEffect(() => {
    const state = useProductsStore.getState();
    if (state.preserveFilter) {
      state.setPreserveFilter(false);
    } else {
      state.setOwner(role);
      state.setStatus("All");
    }
    state.setQuery("");
  }, [role]);
  const close = () => {
    open(null);
    review(null);
    if (error) clear();
  };
  return (
    <>
      <WorkspaceTitle title={t("Products")}>
        <button className="primary" disabled={paused} onClick={() => open("new")}>
          <Plus size={18} />
          {t("Add product")}
        </button>
      </WorkspaceTitle>
      {paused && (
        <div className="warning">{t("Supplier submissions are paused.")}</div>
      )}
      {role !== "admin" && (
        <div className={paused ? "warning" : "info"}>
          {t(
            paused
              ? "Supplier submissions are paused."
              : shop.settings.review
                ? "Products stay off the storefront until approved."
                : "New submissions publish immediately.",
          )}
        </div>
      )}
      <ProductListSection
        role={role}
        paused={paused}
        onEdit={open}
        onReject={review}
      />
      {edit && (
        <ProductEditorView
          product={edit === "new" ? undefined : edit}
          role={role}
          close={close}
          onCreated={() => {
            setOwner(role);
            setStatus("All");
            setQuery("");
            open(null);
          }}
        />
      )}
      {reject && <RejectProductDialog product={reject} role={role} close={close} />}
    </>
  );
}
