import { GraduationCap, PackagePlus, ShoppingCart } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Photo } from "@shop/core/ui";
import { useShop } from "@shop/shared/state/use_shop";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import {
  bundleAvailable,
  bundleStock,
  type Bundle,
  type BundleIndex,
} from "@shop/shared/domain/bundles";
import type { Shop } from "@shop/shared/domain/shop";
import "../styles/kits.css";

/**
 * Kits and student collections: curated sets of products sold as one unit, tagged with the
 * academic year they are for. A kit is a bundle in the store, so the cart and checkout already
 * treat it as one line with one price.
 */
function index(shop: Shop): BundleIndex {
  return {
    bundles: shop.bundles ?? [],
    offers: shop.products.flatMap((product) =>
      (product.offers ?? []).map((offer) => ({
        id: offer.id,
        productId: offer.productId,
        supplier: offer.supplier,
        stock: offer.stock,
        status: offer.status,
      })),
    ),
  };
}

function components(shop: Shop, kit: Bundle) {
  return kit.components.map((component) => {
    const product = shop.products.find((row) =>
      (row.offers ?? []).some((offer) => offer.id === component.offerId),
    );
    return {
      key: component.offerId,
      name: product?.name ?? component.offerId,
      ar: product?.ar,
      quantity: component.quantity,
    };
  });
}

export function KitsView() {
  const { shop, send } = useShop();
  const { t, label, money, number } = useLocale();
  const { openCart, openScope } = useStorefrontNavigation();
  const kits = [...(shop.bundles ?? [])]
    .filter((kit) => kit.status === "Published")
    .sort((a, b) => (a.year ?? 99) - (b.year ?? 99));
  const suppliers = shop.suppliers ?? [];
  const stockOf = index(shop);
  const years = [...new Set(kits.map((kit) => kit.year))].sort(
    (a, b) => (a ?? 99) - (b ?? 99),
  );
  return (
    <div className="shopping-flow stack">
      <h1>{t("Kits and student collections")}</h1>
      <p className="muted">
        {t("A kit is one set from one supplier, bought in one step.")}
      </p>
      {kits.length === 0 && (
        <div className="purchase-panel stack">
          <strong>{t("No kits yet.")}</strong>
          <small>{t("A kit is a set of products from one seller, ready in one step.")}</small>
          <button className="secondary" onClick={() => openScope("Shop all")}>
            {t("Browse products")}
          </button>
        </div>
      )}
      <div className="kit-years">
        {years.map((year) => (
          <section key={year ?? 0}>
          <div className="between heading">
            <h2 className="inline">
              <GraduationCap size={20} />
              {year ? t("Year {{year}}", { year: number(year) }) : t("Every year")}
            </h2>
          </div>
          <div className="kit-grid">
            {kits
              .filter((kit) => kit.year === year)
              .map((kit) => {
                const room = bundleStock(kit, stockOf);
                const sellable = bundleAvailable(kit, stockOf);
                const supplier = suppliers.find((row) => row.id === kit.supplier);
                return (
                  <article className="purchase-panel stack kit-card" key={kit.id}>
                    <div className="kit-head">
                      <span className="kit-picture">
                        <Photo image={kit.image} photos={kit.photos} />
                      </span>
                      <div className="stack">
                        <strong>
                          <bdi>{label(kit)}</bdi>
                        </strong>
                        <small>
                          {supplier ? <bdi>{label(supplier)}</bdi> : null} ·{" "}
                          {number(kit.components.length)} {t("products")}
                        </small>
                      </div>
                    </div>
                    <ul className="kit-lines">
                      {components(shop, kit).map((line) => (
                        <li key={line.key}>
                          <bdi>{label(line)}</bdi>
                          <bdi>× {number(line.quantity)}</bdi>
                        </li>
                      ))}
                    </ul>
                    <div className="between">
                      <span className="price">
                        <strong>
                          <bdi>{money(kit.price)}</bdi>
                        </strong>
                        {kit.original && (
                          <del>
                            <bdi>{money(kit.original)}</bdi>
                          </del>
                        )}
                      </span>
                      <small>
                        {sellable
                          ? t("{{count}} in stock", { count: number(room) })
                          : t("Out of stock")}
                      </small>
                    </div>
                    <button
                      className="primary"
                      disabled={!sellable}
                      onClick={() => {
                        if (
                          send(
                            { type: "quantity", bundleId: kit.id, id: kit.id, value: 1 },
                            "Added to cart",
                          )
                        )
                          openCart();
                      }}
                    >
                      {sellable ? <ShoppingCart size={18} /> : <PackagePlus size={18} />}
                      {sellable ? t("Add kit to cart") : t("Out of stock")}
                    </button>
                  </article>
                );
              })}
          </div>
        </section>
      ))}
      </div>
    </div>
  );
}
