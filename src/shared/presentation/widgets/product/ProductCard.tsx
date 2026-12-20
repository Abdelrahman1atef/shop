import { useNavigate } from "react-router";
import { useLocale } from "../../../../core/i18n";
import { Photo } from "../../../../core/ui";
import { routeNames } from "../../../../core/router/route_names";
import { optionsFor } from "../../../domain/options";
import type { Product } from "../../../domain/shop";
import { FavoriteButton } from "./FavoriteButton";
import { OfferBadge } from "./OfferBadge";
import { PriceTag } from "./PriceTag";
import { ProductActions } from "./ProductActions";

export function ProductCard({
  product: p,
  packed = false,
}: {
  product: Product;
  packed?: boolean;
}) {
  const { t, label, money } = useLocale();
  const navigate = useNavigate();
  const pack = packed ? p.pack : undefined;
  const listing = pack
    ? { ...p, price: pack.price, original: pack.original }
    : p;
  const unavailable = !!pack && p.stock < pack.size;
  const href = "/#" + routeNames.customer.product(p.id, !!pack);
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
          navigate(routeNames.customer.product(p.id, !!pack));
        }}
      >
        <span className="picture">
          <Photo image={p.image} />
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
      {p.pack && (
        <div className="package-note">
          <span>
            {t("Pack of")} {p.pack.size}
          </span>
          {pack ? (
            <small>
              {t("Single unit")} · <bdi>{money(p.price)}</bdi>
            </small>
          ) : (
            <small>
              <bdi>{money(p.pack.price)}</bdi>{" "}
              {p.pack.original && (
                <del>
                  <bdi>{money(p.pack.original)}</bdi>
                </del>
              )}
            </small>
          )}
        </div>
      )}
      <PriceTag product={listing} />
      {(optionsFor(p).length || p.pack) && p.stock ? (
        <button
          className="primary add"
          onClick={() =>
            navigate(routeNames.customer.product(p.id, !unavailable && !!pack))
          }
        >
          {t(
            unavailable
              ? "View single unit"
              : pack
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
