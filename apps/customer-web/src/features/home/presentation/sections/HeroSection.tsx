import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useHomeStore } from "../../state/home_store";
import { useHomeRouter } from "../../router/home_router";
import type { Banner, Shop } from "@shop/shared/domain/shop";
import { BannerImage } from "../widgets/BannerArt";

export function HeroSection({
  banners,
  pages,
}: {
  banners: Banner[];
  pages: Shop["pages"];
}) {
  const { t, rtl } = useLocale();
  const chosen = useHomeStore((state) => state.banner);
  const choose = useHomeStore((state) => state.chooseBanner);
  const { openScope } = useHomeRouter();
  if (!banners.length) return null;
  const index = Math.max(
    0,
    banners.findIndex((b) => b.id === chosen),
  );
  const banner = banners[index];
  const language = rtl ? "ar" : "en";
  const { title, intro, body } = pages[banner.id][language];
  return (
    <section
      className={"hero " + banner.id + "-slide"}
      aria-label={t("Featured collections")}
    >
      <BannerImage banner={banner} />
      <div key={index} className="hero-copy" aria-live="polite">
        <h1>
          {title}
          <br />
          {intro}
        </h1>
        <p>{body}</p>
        <button className="primary btn--lg" onClick={() => openScope(banner.target)}>
          {t("Shop now")}
          <ArrowRight className="direction" size={19} />
        </button>
      </div>
      {banners.length > 1 && (
        <>
          <div className="dots">
            {banners.map(({ id }, i) => (
              <button
                key={id}
                aria-label={pages[id][language].title}
                aria-pressed={i === index}
                onClick={() => choose(id)}
              />
            ))}
          </div>
          <div className="arrows inline">
            <button
              className="icon"
              aria-label={t("Previous slide")}
              onClick={() =>
                choose(banners[(index + banners.length - 1) % banners.length].id)
              }
            >
              <ChevronLeft className="direction" size={21} />
            </button>
            <button
              className="icon"
              aria-label={t("Next slide")}
              onClick={() => choose(banners[(index + 1) % banners.length].id)}
            >
              <ChevronRight className="direction" size={21} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
