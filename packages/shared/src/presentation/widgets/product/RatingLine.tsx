import { Star } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { formatNumber } from "@shop/core/utils/number";

/** A mean rating to one decimal, in the reader's digits and decimal mark (٤٫٦ / 4.6). */
export function ratingText(average: number, locale: string): string {
  return formatNumber(average, locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/** Five stars, filled to the nearest whole one, for a mean rating. */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const filled = Math.round(value);
  return (
    <span className="stars" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((step) => (
        <Star
          key={step}
          size={size}
          className={step <= filled ? "star star--on" : "star"}
          fill={step <= filled ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

/**
 * A product's rating, as a card and a page both show it: the mean, the stars and how many people
 * wrote it. The number is the reviews' own mean; nothing here rounds it into a nicer figure.
 */
export function RatingLine({
  average,
  count,
  size = 14,
}: {
  average?: number;
  count: number;
  size?: number;
}) {
  const { t, number, locale } = useLocale();
  if (!count || average === undefined) return null;
  const shown = ratingText(average, locale);
  return (
    <span
      className="rating"
      aria-label={t("Rated {{rating}} out of 5 from {{count}} reviews", {
        rating: shown,
        count: number(count),
      })}
    >
      <Stars value={average} size={size} />
      <b>{shown}</b>
      <small>({number(count)})</small>
    </span>
  );
}
