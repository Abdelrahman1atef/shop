import { ChevronRight } from "lucide-react";
import { useLocale } from "../../../../core/i18n";
import { useNavigate } from "react-router";
import { WorkspaceTitle } from "../../../../shared/presentation/widgets/WorkspaceTitle";
import type { Role } from "../../../../shared/domain/shop";
import { OverviewMetricsSection } from "../sections/OverviewMetricsSection";
import { ProductListSection } from "../sections/ProductListSection";

export function OverviewView({ role }: { role: Role }) {
  const { t } = useLocale();
  const navigate = useNavigate();
  return (
    <>
      <WorkspaceTitle
        title={t(role === "admin" ? "Store overview" : "Supplier overview")}
      />
      <OverviewMetricsSection role={role} />
      <div className="between">
        <h3>{t("Recent products")}</h3>
        <button className="text-link" onClick={() => navigate("/products")}>
          {t("View all")}
          <ChevronRight className="direction" size={17} />
        </button>
      </div>
      <ProductListSection
        role={role}
        paused={role !== "admin"}
        limit={6}
        onEdit={() => navigate("/products")}
        onReject={() => navigate("/products")}
      />
    </>
  );
}
