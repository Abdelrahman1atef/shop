import type { Product } from "@shop/shared/domain/shop";
import { ProductGridSection } from "@shop/shared/presentation/widgets/product/ProductGridSection";

/** The best-sellers grid. Its heading belongs to the home row, which the admin composes. */
export function BestSellersSection({ products }: { products: Product[] }) {
  return <ProductGridSection products={products} />;
}
