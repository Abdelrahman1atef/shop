import { useState } from "react";
import { Check, Store } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { StatePanel } from "@shop/core/ui";
import { useShop } from "@shop/shared/state/use_shop";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { followedSuppliers, supplierOffers } from "@shop/shared/domain/following";
import {
  Pagination,
  usePageSize,
} from "@shop/shared/presentation/widgets/Pagination";
import "../styles/suppliers.css";

/**
 * Sellers a shopper can follow. Following keeps a seller to hand and lets the home page show what
 * they have today; it is the shopper's own list of sellers, not a seller's favourites.
 */
export function SuppliersView() {
  const { shop, send } = useShop();
  const { t, label, money, number } = useLocale();
  const { openCart, openScope } = useStorefrontNavigation();
  const suppliers = shop.suppliers ?? [];
  const followed = new Set(followedSuppliers(shop).map((row) => row.id));
  // A shopper meets the same hundred sellers the workspace does, so the directory pages too.
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = usePageSize("storefront-suppliers", 25);
  const lastPage = Math.max(0, Math.ceil(suppliers.length / pageSize) - 1);
  const current = Math.min(page, lastPage);
  const visible = suppliers.slice(
    current * pageSize,
    current * pageSize + pageSize,
  );
  return (
    <div className="shopping-flow stack">
      <h1>{t("Suppliers")}</h1>
      <p className="muted">
        {t("Follow a seller to keep their offers close and see them on your home page.")}
      </p>
      {suppliers.length === 0 && (
        <StatePanel
          tone="empty"
          title={t("No suppliers yet.")}
          detail={t("Sellers appear here as they join the shop.")}
          action={{ label: t("Browse products"), onClick: () => openScope("Shop all") }}
        />
      )}
      <div className="supplier-cards">
        {visible.map((supplier) => {
          const offers = supplierOffers(shop, supplier.id);
          const following = followed.has(supplier.id);
          return (
            <article className="purchase-panel stack supplier-card" key={supplier.id}>
              <div className="between">
                <div className="stack">
                  <strong className="inline">
                    <Store size={18} />
                    <bdi>{label(supplier)}</bdi>
                  </strong>
                  <small>
                    <bdi>{supplier.area}</bdi> · {number(supplier.rating)} ★
                  </small>
                </div>
                <button
                  className={following ? "secondary" : "primary"}
                  aria-pressed={following}
                  onClick={() =>
                    send(
                      { type: "follow", supplier: supplier.id },
                      following ? "Unfollowed" : "Following",
                    )
                  }
                >
                  {following && <Check size={16} />}
                  {t(following ? "Following" : "Follow")}
                </button>
              </div>
              <small className="muted">
                {number(offers.length)} {t("offers in stock")}
              </small>
              {following && offers.length > 0 && (
                <ul className="supplier-offers">
                  {offers.slice(0, 5).map(({ offer, product }) => (
                    <li key={offer.id}>
                      <bdi>{label(product)}</bdi>
                      <bdi>{money(offer.price)}</bdi>
                      <button
                        className="text-link"
                        onClick={() => {
                          if (
                            send(
                              {
                                type: "quantity",
                                id: product.id,
                                offerId: offer.id,
                                value: 1,
                              },
                              "Added to cart",
                            )
                          )
                            openCart();
                        }}
                      >
                        {t("Add to cart")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </div>
      <Pagination
        page={current}
        pageSize={pageSize}
        total={suppliers.length}
        onPage={setPage}
        onPageSize={(size) => {
          setPageSize(size);
          setPage(0);
        }}
        label={t("Supplier pages")}
      />
    </div>
  );
}
