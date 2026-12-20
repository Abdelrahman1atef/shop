import { ArrowRight } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { SkeletonGroup, SkeletonText } from "@shop/core/ui";
import type { PageId } from "../../../../domain/content";
import { ScreenState } from "../../../../presentation/widgets/ScreenState";
import { useShopReload } from "../../../../state/use_shop";
import { useStorefrontNavigation } from "../../../../presentation/navigation/storefront_navigation";
import { useStorePage } from "../../state/use_store_page";
import { PageArticle } from "../widgets/PageArticle";

export function StorePageView({ id }: { id: PageId }) {
  const { t, rtl } = useLocale();
  const { openScope } = useStorefrontNavigation();
  const reload = useShopReload();
  const screen = useStorePage(id);
  const page = screen.status === "success" ? screen.page : undefined;
  return (
    <div className="store-info">
      <button className="text-link" onClick={() => openScope("Home")}>
        {t("Home")}
      </button>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading the page…")}>
            <SkeletonText lines={6} />
          </SkeletonGroup>
        }
        empty={
          page
            ? undefined
            : {
                title: t("Page not found"),
                detail: t("We could not find the page you were looking for."),
                action: {
                  label: t("Back to the store"),
                  onClick: () => openScope("Home"),
                },
              }
        }
        errorTitle={t("We could not load this page.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
        {page && (
          <>
            <PageArticle
              page={page.id}
              copy={page.copy}
              language={rtl ? "ar" : "en"}
            />
            <button className="primary" onClick={() => openScope("Shop all")}>
              {t("Shop all")}
              <ArrowRight size={17} className="direction" />
            </button>
          </>
        )}
      </ScreenState>
    </div>
  );
}
