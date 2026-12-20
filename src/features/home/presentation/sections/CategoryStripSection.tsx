import { useLocale } from "../../../../core/i18n";
import { Photo } from "../../../../core/ui";
import type { CatalogCategory } from "../../../../shared/domain/shop";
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
          <Photo image={category.image} />
          <bdi>{label(category)}</bdi>
        </button>
      ))}
    </div>
  );
}
