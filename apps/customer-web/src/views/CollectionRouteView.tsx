import { Navigate, useParams } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { useCategories } from "@shop/shared/state/use_categories";
import { useShop } from "@shop/shared/state/use_shop";
import { isCollection } from "../features/catalog/data/model/enums/collections";
import { CatalogView } from "../features/catalog/presentation/views/CatalogView";
import { NotFoundView } from "./NotFoundView";

/** Unknown collection names show the not-found page; removed cat-* ids go home. */
export function CollectionRouteView() {
  const { collection } = useParams();
  const { language } = useLocale();
  // The categories the storefront lists come from the API, so a route is known when that read
  // knows it: a category id from the API is not in the demo store's own list.
  const { categories, from } = useCategories(language);
  const { shop } = useShop();
  const name = decodeURIComponent(collection ?? "");
  const known =
    shop.categories.some((category) => category.id === name) ||
    (from === "api" && categories.some((category) => category.id === name)) ||
    isCollection(name) ||
    name === "Wishlist";
  const removed = !known && name.startsWith("cat-");
  if (known) return <CatalogView />;
  return removed ? <Navigate to="/" replace /> : <NotFoundView />;
}
