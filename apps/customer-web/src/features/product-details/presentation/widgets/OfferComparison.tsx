import { Check, Store } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { bestOffer } from "@shop/shared/domain/offers";
import { shipsOn } from "@shop/shared/domain/order_service";
import { supplierById } from "@shop/shared/domain/suppliers";
import type { Product } from "@shop/shared/domain/shop";
import { useShop } from "@shop/shared/state/use_shop";
import "../styles/details.css";

/**
 * The same product sold by more than one supplier, compared where the buyer chooses: price,
 * stock, how long the supplier takes to ship it, and the return window that comes with it.
 *
 * This is what the marketplace model is for (decisions 4 and 8): a product is one catalogue
 * record, and each supplier's listing of it is an offer with its own price, stock and terms. The
 * page leads with the cheapest offer in stock and lets the buyer take another one, which is the
 * offer the cart line then names.
 */
export function OfferComparison({
  p,
  chosen,
  choose,
}: {
  p: Product;
  chosen?: string;
  choose: (offerId: string) => void;
}) {
  const { shop } = useShop();
  const { t, label, money, number, date } = useLocale();
  const suppliers = shop.suppliers ?? [];
  const offers = (p.offers ?? []).filter((offer) => offer.status === "Published");
  if (offers.length < 2) return null;
  const cheapest = bestOffer(offers)?.price;
  const now = new Date().toISOString();
  const ships = (days: number) =>
    days === 0
      ? t("Ships the same day")
      : days === 1
        ? t("Ships in 1 day")
        : t("Ships in {{days}} days", { days: number(days) });
  return (
    <section className="offer-compare section" aria-label={t("Compare suppliers")}>
      <h2 className="inline">
        <Store size={22} />
        {t("Compare suppliers")}
      </h2>
      <div className="offer-rows">
        {offers.map((offer) => {
          const supplier = supplierById(suppliers, offer.supplier);
          const days = supplier?.prepDays ?? 1;
          const picked = offer.id === chosen;
          return (
            <article
              key={offer.id}
              className={"offer-row" + (picked ? " picked" : "")}
            >
              <div className="offer-who">
                <strong>{supplier ? label(supplier) : offer.supplier}</strong>
                <small>
                  {t("SKU")} <bdi>{offer.sku}</bdi>
                </small>
              </div>
              <div className="offer-price">
                <bdi>{money(offer.price)}</bdi>
                {offer.price === cheapest && (
                  <span className="pill Published">{t("Lowest price")}</span>
                )}
              </div>
              <div className="offer-terms">
                <small>{ships(days)}</small>
                {shipsOn(now, supplier) && (
                  <small>
                    {t("Leaves the supplier on {{date}}", {
                      date: date(shipsOn(now, supplier)!.slice(0, 10)),
                    })}
                  </small>
                )}
                <small>
                  {t("{{days}}-day return window", {
                    days: number(supplier?.returnWindowDays ?? 14),
                  })}
                </small>
              </div>
              <div className="offer-stock">
                {offer.stock > 0 ? (
                  <small className="availability">
                    <i />
                    {number(offer.stock)} {t("in stock")}
                  </small>
                ) : (
                  <small className="sold-out">{t("Out of stock")}</small>
                )}
              </div>
              <button
                className={picked ? "secondary" : "primary"}
                aria-pressed={picked}
                disabled={offer.stock === 0}
                onClick={() => choose(offer.id)}
              >
                {picked && <Check size={17} />}
                {picked ? t("Selected") : t("Choose")}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
