import type { Product } from "../../../domain/shop";

export function OfferBadge({ product }: { product: Product }) {
  if (!product.original) return null;
  return (
    <span className="sale">
      <bdi dir="ltr">
        −{Math.round((1 - product.price / product.original) * 100)}%
      </bdi>
    </span>
  );
}
