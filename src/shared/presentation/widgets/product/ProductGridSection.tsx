import { useLocale } from "../../../../core/i18n";
import type { Product } from "../../../domain/shop";
import { ProductCard } from "./ProductCard";

export function ProductGridSection({
  products,
  packages = false,
  offers = false,
}: {
  products: Product[];
  packages?: boolean;
  offers?: boolean;
}) {
  const { t } = useLocale();
  return (
    <div className="grid">
      {products.map((p) => (
        <ProductCard
          key={p.id}
          product={p}
          packed={
            !!p.pack &&
            (packages || (offers && !p.original && !!p.pack.original))
          }
        />
      ))}
      {!products.length && (
        <p className="muted empty">{t("No products found.")}</p>
      )}
    </div>
  );
}
