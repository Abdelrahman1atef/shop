import { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useParams } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { SkeletonGroup, SkeletonRows } from "@shop/core/ui";
import { ProductGridSection } from "@shop/shared/presentation/widgets/product/ProductGridSection";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { useShop } from "@shop/shared/state/use_shop";
import { useCategories } from "@shop/shared/state/use_categories";
import { configuredName, defaults } from "@shop/shared/domain/options";
import { bestOffer } from "@shop/shared/domain/offers";
import type { Product } from "@shop/shared/domain/shop";
import type { ProductDetails } from "../../data/model/responses/product_details";
import { useProductDetailsStore } from "../../state/product_details_store";
import { useProductDetails } from "../../state/use_product_details";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { PurchaseSection } from "../sections/PurchaseSection";
import { ReviewsSection } from "../sections/ReviewsSection";
import { ProductGallery } from "../widgets/ProductGallery";
import { OfferComparison } from "../widgets/OfferComparison";
import "../styles/details.css";

export function ProductDetailsView() {
  const { id = "", format } = useParams();
  return (
    <ProductDetailsScreen
      key={id + "/" + (format ?? "")}
      id={id}
      packed={format === "pack"}
    />
  );
}

function ProductDetailsScreen({ id, packed }: { id: string; packed: boolean }) {
  const { t } = useLocale();
  const { openScope } = useStorefrontNavigation();
  const screen = useProductDetails(id, packed);
  const packSize = useProductDetailsStore((state) => state.packSize);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, []);
  const details = screen.status === "success" ? screen.details : undefined;
  const p = details?.product;
  const { send } = useShop();
  // Opening a product is what a person did, and the home page's rows are built from it. The
  // record is written once per product opened: the store update re-renders this screen, and an
  // effect that fired again on every render would keep writing.
  const visited = useRef("");
  useEffect(() => {
    if (!p || visited.current === p.id) return;
    visited.current = p.id;
    send({ type: "view", id: p.id });
  }, [p, send]);
  const pack = p?.pack?.size === packSize ? p?.pack : undefined;
  return (
    <div className="product-page" ref={root}>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading product…")}>
            <SkeletonRows count={4} height={72} />
          </SkeletonGroup>
        }
        empty={
          p
            ? undefined
            : {
                title: t("Product unavailable"),
                detail: t("It may have been unpublished or removed."),
                action: {
                  label: t("Shop all"),
                  onClick: () => openScope("Shop all"),
                },
              }
        }
        errorTitle={t("We could not load this product.")}
        onRetry={screen.retry}
        retryLabel={t("Retry")}
      >
        {p && details && (
          <ProductPage product={p} details={details} pack={pack} />
        )}
      </ScreenState>
    </div>
  );
}

function ProductPage({
  product: p,
  details,
  pack,
}: {
  product: Product;
  details: ProductDetails;
  pack?: Product["pack"];
}) {
  const { t, label, language } = useLocale();
  // The category the page shows in its breadcrumb comes from the same read the navigation uses,
  // so an API product's category id resolves instead of being assumed to be in the demo store.
  const { categories } = useCategories(language);
  const category = categories.find((candidate) => candidate.id === p.category);
  const { openScope } = useStorefrontNavigation();
  // The page leads with the cheapest published offer in stock, and the comparison below it moves
  // the page onto another supplier's listing. The cart line then names that offer.
  const published = (p.offers ?? []).filter((offer) => offer.status === "Published");
  const [picked, pick] = useState(
    () => bestOffer(published)?.id ?? published[0]?.id,
  );
  const offer =
    published.find((candidate) => candidate.id === picked) ?? published[0];
  return (
    <>
      <div className="crumbs inline">
        <button title={t("Home")} onClick={() => openScope("Home")}>
          {t("Home")}
        </button>
        <ChevronRight size={14} className="direction" />
        {category && (
          <button
            title={label(category)}
            onClick={() => openScope(p.category)}
          >
            <bdi>{label(category)}</bdi>
          </button>
        )}
        <ChevronRight size={14} className="direction" />
        <span title={configuredName(label(p), defaults(p))}>
          {configuredName(label(p), defaults(p))}
        </span>
      </div>
      <div className="product-layout">
        <ProductGallery p={p} packed={!!pack} />
        <PurchaseSection p={p} offer={offer} />
      </div>
      <OfferComparison p={p} chosen={offer?.id} choose={pick} />
      <ReviewsSection product={p} />
      {!!details.related.length && (
        <section className="related">
          <h2>{t("You may also like")}</h2>
          <ProductGridSection products={details.related} />
        </section>
      )}
    </>
  );
}
