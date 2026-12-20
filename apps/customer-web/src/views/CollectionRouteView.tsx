import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { useShop } from "@shop/shared/state/use_shop";
import { isCollection } from "../features/catalog/data/model/enums/collections";
import { CatalogView } from "../features/catalog/presentation/views/CatalogView";
import { NotFoundView } from "./NotFoundView";

/** Unknown collection names show the not-found page; removed cat-* ids go home. */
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
  if (known) return <CatalogView />;
  return removed ? null : <NotFoundView />;
}
