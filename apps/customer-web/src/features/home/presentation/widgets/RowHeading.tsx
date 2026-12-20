import { ArrowRight } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { sectionHeading, type HomeSection, type HomeSectionId } from "@shop/shared/domain/home";

/** The store's own heading for a row, used when the admin did not write one. */
const defaultHeadings: Record<Exclude<HomeSectionId, "hero">, string> = {
  categories: "Shop by category",
  recentlyViewed: "Recently viewed",
  buyAgain: "Buy again",
  followedSellers: "From suppliers you follow",
  bestSellers: "Best sellers",
};

/**
 * One row's heading: the admin's words when they wrote any, the store's own copy otherwise, with
 * the row's "view all" action beside it.
 */
export function RowHeading({
  section,
  action,
}: {
  section: HomeSection;
  action?: { label: string; onClick: () => void };
}) {
  const { t, language } = useLocale();
  const id = section.id === "hero" ? "bestSellers" : section.id;
  return (
    <div className="between heading">
      <h2>{sectionHeading(section, language === "ar" ? "ar" : "en", t(defaultHeadings[id]))}</h2>
      {action && (
        <button className="text-link" onClick={action.onClick}>
          {action.label}
          <ArrowRight className="direction" size={17} />
        </button>
      )}
    </div>
  );
}
