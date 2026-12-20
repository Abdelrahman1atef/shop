import { useLocale } from "../../../../core/i18n";
import type { Product } from "../../../domain/shop";

export function PriceTag({ product: p }: { product: Product }) {
  const { money } = useLocale();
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
