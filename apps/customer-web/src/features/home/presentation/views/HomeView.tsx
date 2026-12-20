import { useLocale } from "@shop/core/i18n";
import { SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { useHomeScreen } from "../../state/use_home_screen";
import { useHomeRouter } from "../../router/home_router";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { useShopReload } from "@shop/shared/state/use_shop";
import type { HomeHighlights } from "../../data/model/responses/home_highlights";
import { HeroSection } from "../sections/HeroSection";
import { CategoryStripSection } from "../sections/CategoryStripSection";
import { BestSellersSection } from "../sections/BestSellersSection";
import { BuyAgainSection } from "../sections/BuyAgainSection";
import {
  FollowedSellersSection,
  RecentlyViewedSection,
} from "../sections/PersonalRowsSection";

export function HomeView() {
  const { t } = useLocale();
  const screen = useHomeScreen();
  const { openScope } = useHomeRouter();
  const reload = useShopReload();
  return (
    <ScreenState
      screen={screen}
      loading={
        <SkeletonGroup label={t("Loading the home page…")}>
          <SkeletonCards count={1} height={360} />
          <SkeletonCards count={8} />
        </SkeletonGroup>
      }
      errorTitle={t("We could not load the home page.")}
      onRetry={reload}
      retryLabel={t("Retry")}
    >
      {screen.status === "success" && (
        <HomeSections highlights={screen.highlights} openScope={openScope} />
      )}
    </ScreenState>
  );
}

function HomeSections({
  highlights,
  openScope,
}: {
  highlights: HomeHighlights;
  openScope: (target: string) => void;
}) {
  const { t } = useLocale();
  const { banners, categories, bestSellers, pages } = highlights;
  return (
    <>
      <HeroSection
        banners={banners}
        categories={categories}
        bestSellers={bestSellers}
        pages={pages}
      />
      {categories.length > 0 && (
        <section>
          <div className="between heading">
            <h2>{t("Shop by category")}</h2>
            <button className="text-link" onClick={() => openScope("Shop all")}>
              {t("View all")}
            </button>
          </div>
          <CategoryStripSection categories={categories} />
        </section>
      )}
      <RecentlyViewedSection />
      <BuyAgainSection />
      <FollowedSellersSection />
      <BestSellersSection products={bestSellers} />
    </>
  );
}
