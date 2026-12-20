import type { ReactNode } from "react";
import { useLocale } from "@shop/core/i18n";
import { SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { homeSection, type HomeSectionId } from "@shop/shared/domain/home";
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
import { RowHeading } from "../widgets/RowHeading";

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

/**
 * The home page, in the order the admin put it in: every row the admin kept, with the heading and
 * the size they gave it. A row that has nothing to show still renders nothing.
 */
function HomeSections({
  highlights,
  openScope,
}: {
  highlights: HomeHighlights;
  openScope: (target: string) => void;
}) {
  const { t } = useLocale();
  const { home, banners, categories, bestSellers, pages } = highlights;
  const section = (id: HomeSectionId) => homeSection(home, id);
  const rows: Record<HomeSectionId, ReactNode> = {
    hero: (
      <HeroSection
        key="hero"
        banners={banners}
        categories={categories}
        bestSellers={bestSellers}
        pages={pages}
      />
    ),
    categories: categories.length ? (
      <section key="categories">
        <RowHeading
          section={section("categories")}
          action={{ label: t("View all"), onClick: () => openScope("Shop all") }}
        />
        <CategoryStripSection categories={categories} />
      </section>
    ) : null,
    recentlyViewed: (
      <RecentlyViewedSection key="recentlyViewed" section={section("recentlyViewed")} />
    ),
    buyAgain: <BuyAgainSection key="buyAgain" section={section("buyAgain")} />,
    followedSellers: (
      <FollowedSellersSection
        key="followedSellers"
        section={section("followedSellers")}
      />
    ),
    bestSellers: bestSellers.length ? (
      <section key="bestSellers">
        <RowHeading
          section={section("bestSellers")}
          action={{ label: t("View all"), onClick: () => openScope("Best sellers") }}
        />
        <BestSellersSection products={bestSellers} />
      </section>
    ) : null,
  };
  return (
    <>
      {home.sections
        .filter((row) => row.visible)
        .map((row) => rows[row.id])
        .filter(Boolean)}
    </>
  );
}
