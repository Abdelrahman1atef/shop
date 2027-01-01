import { useLocale } from "@shop/core/i18n";
import {
  productRating,
  productReviews,
} from "@shop/shared/domain/ratings";
import type { Product } from "@shop/shared/domain/shop";
import { Stars, ratingText } from "@shop/shared/presentation/widgets/product/RatingLine";
import { useShop } from "@shop/shared/state/use_shop";
import { catalogSource } from "@shop/shared/state/catalog";
import "../styles/details.css";

/**
 * What buyers said about this product.
 *
 * Every review here was written against a delivered order line, so the list is the whole of what
 * the store knows and nothing else: no imported quotes, no aggregate score without reviews behind
 * it. A product nobody has reviewed says so and explains where reviews come from, rather than
 * showing an empty five-star frame that reads as a rating.
 */
export function ReviewsSection({ product }: { product: Product }) {
  const { shop } = useShop();
  const { t, number, date, locale } = useLocale();
  // The catalogue API serves no reviews, so in API mode this store knows nothing about them.
  // An empty section here would tell a buyer that nobody reviewed the product, which is a
  // claim the data does not support.
  if (catalogSource() === "api") return null;
  const reviews = productReviews(shop.reviews, product.id);
  const rating = productRating(shop.reviews, product.id);
  return (
    <section className="reviews section" aria-label={t("Reviews")}>
      <h2>{t("Reviews")}</h2>
      {reviews.length > 0 && rating.average !== undefined ? (
        <>
          <div className="reviews-summary inline">
            <strong>{ratingText(rating.average, locale)}</strong>
            <Stars value={rating.average} size={17} />
            <small className="muted">
              {t("{{count}} reviews from delivered orders", {
                count: number(rating.count),
              })}
            </small>
          </div>
          <ul className="review-list">
            {reviews.map((review) => (
              <li key={review.orderId + "/" + review.offerId}>
                <div className="between">
                  <Stars value={review.rating} />
                  <small className="muted">
                    {t("Verified purchase")} · {date(review.at)}
                  </small>
                </div>
                {review.text && (
                  <p>
                    <bdi>{review.text}</bdi>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="muted reviews-empty">
          {t("No reviews yet. Reviews come from delivered orders.")}
        </p>
      )}
    </section>
  );
}
