import { useLocale } from "@shop/core/i18n";
import { useHomeScreen } from "../../state/use_home_screen";
import { useHomeRouter } from "../../router/home_router";
import { HeroSection } from "../sections/HeroSection";
import { CategoryStripSection } from "../sections/CategoryStripSection";
import { BestSellersSection } from "../sections/BestSellersSection";

export function HomeView() {
  const { t } = useLocale();
  const screen = useHomeScreen();
  const { openScope } = useHomeRouter();
  if (screen.status === "loading")
    return (
      <p className="muted empty" role="status">
        {t("Loading…")}
      </p>
    );
  if (screen.status === "error")
    return (
      <p className="warning" role="alert">
        {t("We could not load the home page. Reload to try again.")}
      </p>
    );
  const { banners, categories, bestSellers, pages } = screen.highlights;
  return (
    <>
      <HeroSection banners={banners} categories={categories} bestSellers={bestSellers} pages={pages} />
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
      <BestSellersSection products={bestSellers} />
    </>
  );
}
