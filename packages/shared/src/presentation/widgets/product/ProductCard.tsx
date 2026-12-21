import { useNavigate } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { Photo } from "@shop/core/ui";
import { routeNames } from "@shop/core/router/route_names";
import { optionsFor } from "../../../domain/options";
import { lowStock } from "../../../domain/availability";
import { productRating } from "../../../domain/ratings";
import type { Product } from "../../../domain/shop";
import { useShop } from "../../../state/use_shop";
import { FavoriteButton } from "./FavoriteButton";
import { OfferBadge } from "./OfferBadge";
import { PriceTag } from "./PriceTag";
import { ProductActions } from "./ProductActions";
import { RatingLine } from "./RatingLine";

export function ProductCard({
  product: p,
  packed = false,
}: {
  product: Product;
  packed?: boolean;
}) {
  const { t, label, money, number } = useLocale();
  const { shop } = useShop();
  const navigate = useNavigate();
  const rating = productRating(shop.reviews, p.id);
  const pack = p.pack;
  /* A pack product shows its pack price on every card, not only in the pack scopes. */
  const listing = pack
    ? { ...p, price: pack.price, original: pack.original }
    : p;
  const unavailable = !!pack && p.stock < pack.size;
  /* One destination for the whole card: the pack page where the card shows the
     pack, and the single unit whenever that pack cannot be bought. The link and
     the button always agree. */
  const toPack = packed && !!pack && !unavailable;
  const href = "/#" + routeNames.customer.product(p.id, toPack);
  return (
    <article className="product">
      <a
        href={href}
        className="product-main"
        aria-label={p.brand + " " + label(p)}
        onClick={(event) => {
          if (
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            event.shiftKey ||
            event.button !== 0
          )
            return;
          event.preventDefault();
          navigate(routeNames.customer.product(p.id, toPack));
        }}
      >
        <span className="picture">
          <Photo image={p.image} photos={p.photos} />
        </span>
        <small>
          <bdi>{p.brand}</bdi>
        </small>
        <span className="product-name">
          <bdi>{label(p)}</bdi>
        </span>
      </a>
      <OfferBadge product={listing} />
      <FavoriteButton product={p} />
      {/* What other buyers said, and a shelf that is nearly empty. Both are facts about this
          listing, so they sit together under its name. */}
      {(rating.count > 0 || lowStock(p.stock)) && (
        <div className="product-signals inline">
          <RatingLine average={rating.average} count={rating.count} />
          {lowStock(p.stock) && (
            <span className="low-stock">{t("Fewer than 5 left")}</span>
          )}
        </div>
      )}
      {p.pack && (
        <div className="package-note">
          <span>
            {t("Pack of")} {number(p.pack.size)}
          </span>
        </div>
      )}
      {/* The price block is pinned to the bottom of the card and every card reserves the unit
          note line, so the prices themselves line up across a row. */}
      <div className="product-price">
        <PriceTag product={listing} />
        <small className="unit-note">
          {pack && (
            <>
              {t("Single unit")} · <bdi>{money(p.price)}</bdi>
              {p.original && (
                <>
                  {" "}
                  <del>
                    <bdi>{money(p.original)}</bdi>
                  </del>
                </>
              )}
            </>
          )}
        </small>
      </div>
      {(optionsFor(p).length || p.pack) && p.stock ? (
        <button
          className="primary add"
          onClick={() => navigate(routeNames.customer.product(p.id, toPack))}
        >
          {t(
            unavailable
              ? "View single unit"
              : toPack
                ? "Choose package"
                : "Choose options",
          )}
        </button>
      ) : (
        <ProductActions product={p} />
      )}
    </article>
  );
}
