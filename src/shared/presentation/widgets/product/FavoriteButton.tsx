import { Heart } from "lucide-react";
import { useLocale } from "../../../../core/i18n";
import { useShop } from "../../../state/use_shop";
import type { Product } from "../../../domain/shop";

export function FavoriteButton({ product: p }: { product: Product }) {
  const { shop, send } = useShop();
  const { t, label } = useLocale();
  const saved = shop.saved.includes(p.id);
  return (
    <button
      aria-label={t("Wishlist") + " " + label(p)}
      aria-pressed={saved}
      className="icon favorite"
      onClick={() => send({ type: "favorite", id: p.id })}
    >
      <Heart size={20} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
