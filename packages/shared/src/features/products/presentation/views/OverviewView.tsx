import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useNavigate } from "react-router";
import { WorkspaceTitle } from "../../../../presentation/widgets/WorkspaceTitle";
import { useShop } from "../../../../state/use_shop";
import type { Product, Role } from "../../../../domain/shop";
import { OverviewMetricsSection } from "../sections/OverviewMetricsSection";
import { ProductListSection } from "../sections/ProductListSection";
import { RejectProductDialog } from "../sections/RejectProductDialog";
import { ProductEditorView } from "./ProductEditorView";
import { useProductsStore } from "../../state/products_store";

export function OverviewView({ role }: { role: Role }) {
  const { t } = useLocale();
  const navigate = useNavigate();
  const { shop, clear, error } = useShop();
  const setOwner = useProductsStore((state) => state.setOwner);
  const setStatus = useProductsStore((state) => state.setStatus);
  const setPreserveFilter = useProductsStore((state) => state.setPreserveFilter);
  /** Admin sees every owner here; the products screen is told the same before it opens. */
  const openAllProducts = () => {
    if (role === "admin") {
      setOwner("all");
      setStatus("All");
      setPreserveFilter(true);
    }
    navigate("/products");
  };
  const [edit, open] = useState<Product | "new" | null>(null);
  const [reject, review] = useState<Product | null>(null);
  const paused = role !== "admin" && !shop.settings.submissions;
  const close = () => {
    open(null);
    review(null);
    if (error) clear();
  };
  return (
    <>
      <WorkspaceTitle
        title={t(role === "admin" ? "Store overview" : "Supplier overview")}
      >
        <button className="primary" disabled={paused} onClick={() => open("new")}>
          <Plus size={18} />
          {t("Add product")}
        </button>
      </WorkspaceTitle>
      <OverviewMetricsSection role={role} />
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
      <div className="between">
        <h3>{t("Recent products")}</h3>
        <button className="text-link" onClick={openAllProducts}>
          {t("View all")}
          <ChevronRight className="direction" size={17} />
        </button>
      </div>
      <ProductListSection
        role={role}
        paused={paused}
        limit={6}
        allOwners={role === "admin"}
        onEdit={open}
        onReject={review}
      />
      {edit && (
        <ProductEditorView
          product={edit === "new" ? undefined : edit}
          role={role}
          close={close}
          onCreated={() => open(null)}
        />
      )}
      {reject && <RejectProductDialog product={reject} role={role} close={close} />}
    </>
  );
}
