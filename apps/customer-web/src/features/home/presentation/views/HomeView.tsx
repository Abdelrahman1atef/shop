import type { ReactNode } from "react";
import { useLocale } from "@shop/core/i18n";
import { SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { homeSection, type HomeSectionId } from "@shop/shared/domain/home";
import { useHomeScreen } from "../../state/use_home_screen";
import { useHomeRouter } from "../../router/home_router";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { useShop, useShopReload } from "@shop/shared/state/use_shop";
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
  const { shop } = useShop();
  const { home, banners, categories, bestSellers, pages } = highlights;
  // A store with no products has no rows to show, and its hero is not an answer to a shopper who
  // came to buy something. The line stands alone: there is nowhere useful to send them yet.
  const emptyCatalogue = shop.products.length === 0;
  const section = (id: HomeSectionId) => homeSection(home, id);
  const rows: Record<HomeSectionId, ReactNode> = {
    hero: <HeroSection key="hero" banners={banners} pages={pages} />,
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
      {/* First, because it is the only thing on the page a shopper needs to read. */}
      {emptyCatalogue && (
        <div className="purchase-panel stack">
          <strong>{t("Nothing in the store yet. Check back soon.")}</strong>
        </div>
      )}
      {home.sections
        .filter((row) => row.visible)
        .map((row) => rows[row.id])
        .filter(Boolean)}
    </>
  );
}
