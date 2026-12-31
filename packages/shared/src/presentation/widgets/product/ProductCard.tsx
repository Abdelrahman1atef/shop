import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useNavigate } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { Photo } from "@shop/core/ui";
import { routeNames } from "@shop/core/router/route_names";
import { defaults, optionsFor } from "../../../domain/options";
import { bestOffer } from "../../../domain/offers";
import {
  lowStock,
  selectionStock,
  variantSignature,
} from "../../../domain/availability";
import { supplierById } from "../../../domain/suppliers";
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
  /* The listing the card is showing: the offer the product page opens with, so an add from the
     card names the same seller and the same price the page would. */
  const published = (p.offers ?? []).filter(
    (offer) => offer.status === "Published",
  );
  const offer = bestOffer(published) ?? published[0];
  const supplier = supplierById(shop.suppliers ?? [], offer?.supplier ?? "");
  /* A card adds only the one line it can name: a listing with no option to choose and no pack.
     Anything with a choice to make keeps the product page, where the buyer makes it, because a
     card that adds the wrong size or the wrong pack is worse than one that opens the page. */
  const canAdd =
    !optionsFor(p).length && !pack && p.stock > 0 && (offer?.stock ?? p.stock) > 0;
  const selection = defaults(p);
  const shelf = selectionStock(offer, selection);
  /* What the card's stepper counts against: the same configuration already in the cart competes
     for the same shelf, exactly as the store counts it when the add arrives. */
  const inCart = shop.cart
    .filter(
      (line) =>
        line.id === p.id &&
        (line.offerId ?? offer?.id) === offer?.id &&
        variantSignature(offer, line.options ?? selection) ===
          variantSignature(offer, selection),
    )
    .reduce((sum, line) => sum + line.quantity * (line.packSize ?? 1), 0);
  const shelfUnits = Math.min(
    offer?.stock ?? p.stock,
    shelf.perVariant ? shelf.units : Number.POSITIVE_INFINITY,
  );
  const remaining = Math.max(0, shelfUnits - inCart);
  const [amount, setAmount] = useState(1);
  const value = Math.min(amount, Math.max(1, remaining));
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
      {/* What the lead seller promises, on the card, so a buyer can tell a same-day seller from
          a three-day one without opening every listing. */}
      {supplier && (
        <small className="ship-note">
          {supplier.prepDays === 0
            ? t("Ships the same day")
            : supplier.prepDays === 1
              ? t("Ships in 1 day")
              : t("Ships in {{days}} days", {
                  days: number(supplier.prepDays),
                })}
        </small>
      )}
      {canAdd ? (
        <div className="product-buy inline">
          {remaining > 0 && (
            <div className="stepper inline" role="group" aria-label={label(p)}>
              <button
                aria-label={t("Decrease quantity")}
                disabled={value <= 1}
                onClick={() => setAmount(value - 1)}
              >
                <Minus size={16} />
              </button>
              <output aria-label={t("Quantity")}>{number(value)}</output>
              <button
                aria-label={t("Increase quantity")}
                disabled={value >= remaining}
                onClick={() => setAmount(value + 1)}
              >
                <Plus size={16} />
              </button>
            </div>
          )}
          <ProductActions product={p} quantity={value} offerId={offer?.id} />
        </div>
      ) : (optionsFor(p).length || p.pack) && p.stock ? (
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
