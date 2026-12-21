import { useNavigate } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { routeNames } from "@shop/core/router/route_names";
import { useShop } from "@shop/shared/state/use_shop";
import type { HomeSection } from "@shop/shared/domain/home";
import { ProductGridSection } from "@shop/shared/presentation/widgets/product/ProductGridSection";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { recentlyViewed } from "@shop/shared/domain/recent";
import { followedOffers } from "@shop/shared/domain/following";
import { RowHeading } from "../widgets/RowHeading";

/**
 * The rows that are about this person: what they looked at, and what the sellers they follow have
 * today. Both are empty for a first-time visitor, and an empty row is not rendered at all — the
 * best-sellers block is what fills the page then.
 */
export function RecentlyViewedSection({ section }: { section: HomeSection }) {
  const { shop } = useShop();
  const { t } = useLocale();
  const { openScope } = useStorefrontNavigation();
  const products = recentlyViewed(shop, section.limit);
  if (!products.length) return null;
  return (
    <section>
      <RowHeading
        section={section}
        action={{ label: t("View all"), onClick: () => openScope("Shop all") }}
      />
      <ProductGridSection products={products} />
    </section>
  );
}

export function FollowedSellersSection({ section }: { section: HomeSection }) {
  const { shop } = useShop();
  const { t, label, money } = useLocale();
  const navigate = useNavigate();
  const offers = followedOffers(shop, section.limit);
  if (!offers.length) return null;
  return (
    <section>
      <RowHeading
        section={section}
        action={{
          label: t("Suppliers"),
          onClick: () => navigate(routeNames.customer.suppliers),
        }}
      />
      <ul className="grid followed-offers">
        {offers.map(({ offer, product }) => {
          const seller = shop.suppliers?.find((row) => row.id === offer.supplier);
          return (
            <li className="product" key={offer.id}>
              <span className="product-name">
                <bdi>{label(product)}</bdi>
              </span>
              <small>
                <bdi>{seller ? label(seller) : offer.supplier}</bdi>
              </small>
              <div className="price">
                <strong>
                  <bdi>{money(offer.price)}</bdi>
                </strong>
              </div>
              <button
                className="secondary"
                onClick={() => navigate(routeNames.customer.product(product.id))}
              >
                {t("View product")}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
