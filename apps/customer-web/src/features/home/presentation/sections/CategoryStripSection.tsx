import { useLocale } from "@shop/core/i18n";
import { Photo } from "@shop/core/ui";
import type { CatalogCategory } from "@shop/shared/domain/shop";
import { useHomeRouter } from "../../router/home_router";

export function CategoryStripSection({
  categories,
}: {
  categories: CatalogCategory[];
}) {
  const { label } = useLocale();
  const { openScope } = useHomeRouter();
  return (
    <div className="categories">
      {categories.map((category) => (
        <button key={category.id} onClick={() => openScope(category.id)}>
          <Photo image={category.image} photos={category.photos} />
          <bdi>{label(category)}</bdi>
        </button>
      ))}
    </div>
  );
}
