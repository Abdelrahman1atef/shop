import { ArrowRight } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import type { Product } from "@shop/shared/domain/shop";
import { ProductGridSection } from "@shop/shared/presentation/widgets/product/ProductGridSection";
import { useHomeRouter } from "../../router/home_router";

export function BestSellersSection({ products }: { products: Product[] }) {
  const { t } = useLocale();
  const { openScope } = useHomeRouter();
  return (
    <section>
      <div className="between heading">
        <h2>{t("Best sellers")}</h2>
        <button className="text-link" onClick={() => openScope("Best sellers")}>
          {t("View all")}
          <ArrowRight className="direction" size={17} />
        </button>
      </div>
      <ProductGridSection products={products} />
    </section>
  );
}
