import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { useShop } from "../../../shared/state/use_shop";
import { isCollection } from "../../../features/catalog/data/model/enums/collections";
import { CatalogView } from "../../../features/catalog/presentation/views/CatalogView";
import { HomeView } from "../../../features/home/presentation/views/HomeView";

/** Unknown collection names fall back to the storefront home page. */
export function CollectionRouteView() {
  const { collection } = useParams();
  const { shop } = useShop();
  const navigate = useNavigate();
  const name = decodeURIComponent(collection ?? "");
  const known =
    shop.categories.some((category) => category.id === name) ||
    isCollection(name) ||
    name === "Wishlist";
  const removed = !known && name.startsWith("cat-");
  useEffect(() => {
    if (removed) navigate("/", { replace: true });
  }, [removed, navigate]);
  return known ? <CatalogView /> : <HomeView />;
}
