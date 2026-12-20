import { ArrowRight } from "lucide-react";
import { useLocale } from "../../../../core/i18n";
import type { PageId } from "../../../../shared/domain/content";
import { useStorefrontNavigation } from "../../../../shared/presentation/navigation/storefront_navigation";
import { useStorePage } from "../../state/use_store_page";
import { PageArticle } from "../widgets/PageArticle";

export function StorePageView({ id }: { id: PageId }) {
  const { t, rtl } = useLocale();
  const { openScope } = useStorefrontNavigation();
  const screen = useStorePage(id);
  const page = screen.status === "success" ? screen.page : undefined;
  if (!page) return null;
  return (
    <div className="store-info">
      <button className="text-link" onClick={() => openScope("Home")}>
        {t("Home")}
      </button>
      <PageArticle
        page={page.id}
        copy={page.copy}
        language={rtl ? "ar" : "en"}
      />
      <button className="primary" onClick={() => openScope("Shop all")}>
        {t("Shop all")}
        <ArrowRight size={17} className="direction" />
      </button>
    </div>
  );
}
