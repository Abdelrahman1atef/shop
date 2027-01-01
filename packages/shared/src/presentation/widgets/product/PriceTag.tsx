import { useLocale } from "@shop/core/i18n";
import type { Product } from "../../../domain/shop";

export function PriceTag({ product: p }: { product: Product }) {
  const { money, t } = useLocale();
  // A listing without a usable price says so instead of printing a number it does not have:
  // no zero that reads as free, and never NaN. The seller's offer is the only place a price
  // comes from, so a product whose offers are gone lands here.
  if (!Number.isFinite(p.price) || p.price <= 0)
    return (
      <div className="price">
        <strong className="price-missing">{t("Price unavailable")}</strong>
      </div>
    );
  return (
    <div className="price">
      <strong>
        <bdi>{money(p.price)}</bdi>
      </strong>
      {p.original && (
        <del>
          <bdi>{money(p.original)}</bdi>
        </del>
      )}
    </div>
  );
}
