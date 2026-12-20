import { useEffect, useRef } from "react";
import { ChevronRight } from "lucide-react";
import { useParams } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { ProductGridSection } from "@shop/shared/presentation/widgets/product/ProductGridSection";
import { useShop } from "@shop/shared/state/use_shop";
import { configuredName, defaults } from "@shop/shared/domain/options";
import { useProductDetailsStore } from "../../state/product_details_store";
import { useProductDetails } from "../../state/use_product_details";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { PurchaseSection } from "../sections/PurchaseSection";
import { ProductGallery } from "../widgets/ProductGallery";
import "../styles/details.css";

export function ProductDetailsView() {
  const { id = "", format } = useParams();
  return <ProductDetailsScreen key={id + "/" + (format ?? "")} id={id} packed={format === "pack"} />;
}

function ProductDetailsScreen({ id, packed }: { id: string; packed: boolean }) {
  const { t, label } = useLocale();
  const { shop } = useShop();
  const { openScope } = useStorefrontNavigation();
  const screen = useProductDetails(id, packed);
  const packSize = useProductDetailsStore((state) => state.packSize);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, []);
  const details = screen.status === "success" ? screen.details : undefined;
  const p = details?.product;
  const pack = p?.pack?.size === packSize ? p?.pack : undefined;
  if (screen.status === "loading")
    return (
      <div className="stack empty" ref={root}>
        <p className="muted" role="status">
          {t("Loading product…")}
        </p>
      </div>
    );
  if (screen.status === "error")
    return (
      <div className="stack empty" ref={root}>
        <p className="warning" role="alert">
          {t("We could not load this product. Reload to try again.")}
        </p>
      </div>
    );
  if (!p)
    return (
      <div className="stack empty" ref={root}>
        <h1 tabIndex={-1}>{t("Product unavailable")}</h1>
        <button className="secondary" onClick={() => openScope("Shop all")}>
          {t("Shop all")}
        </button>
      </div>
    );
  return (
    <div className="product-page" ref={root}>
      <div className="crumbs inline">
        <button onClick={() => openScope("Home")}>{t("Home")}</button>
        <ChevronRight size={14} className="direction" />
        <button onClick={() => openScope(p.category)}>
          <bdi>{label(shop.categories.find((c) => c.id === p.category)!)}</bdi>
        </button>
        <ChevronRight size={14} className="direction" />
        <span>{configuredName(label(p), defaults(p))}</span>
      </div>
      <div className="product-layout">
        <ProductGallery p={p} packed={!!pack} />
        <PurchaseSection p={p} />
      </div>
      {!!details?.related.length && (
        <section className="related">
          <h2>{t("You may also like")}</h2>
          <ProductGridSection products={details.related} />
        </section>
      )}
    </div>
  );
}
