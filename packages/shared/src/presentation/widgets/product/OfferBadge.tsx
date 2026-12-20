import { useLocale } from "@shop/core/i18n";
import type { Product } from "../../../domain/shop";

export function OfferBadge({ product }: { product: Product }) {
  const { number } = useLocale();
  if (!product.original) return null;
  return (
    <span className="sale">
      <bdi dir="ltr">
        −{number(Math.round((1 - product.price / product.original) * 100))}%
      </bdi>
    </span>
  );
}
