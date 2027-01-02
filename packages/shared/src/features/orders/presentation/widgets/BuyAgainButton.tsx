import { RotateCcw } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../../state/use_shop";
import { reorderLine, reorderPayload } from "../../../../domain/reorder";
import type { Order } from "../../../../domain/shop";

/**
 * Buy the same line again: the same offer, from the same supplier, at the configuration that was
 * bought. When that offer is gone the button is replaced by the reason, because the one thing this
 * must never do is quietly buy a different seller's listing.
 */
export function BuyAgainButton({
  order,
  item,
  compact = false,
}: {
  order: Order;
  item: Order["items"][number];
  compact?: boolean;
}) {
  const { shop, send } = useShop();
  const { t } = useLocale();
  // The shipment that carried this line names the seller it was bought from.
  const shipment = (order.shipments ?? []).find((row) =>
    row.items.some((candidate) => candidate.offerId === item.offerId),
  );
  const line = reorderLine(
    shop,
    item,
    order.date,
    shipment ? { supplier: shipment.supplier } : undefined,
  );
  if (line.state !== "available") {
    return (
      <small className="reorder-note">
        {line.supplierName
          ? t(
              line.state === "gone"
                ? "No longer sold by {{supplier}}"
                : "Out of stock at {{supplier}}",
              { supplier: line.supplierName },
            )
          : t(line.state === "gone" ? "No longer sold" : "Out of stock")}
      </small>
    );
  }
  return (
    <button
      className={compact ? "text-link reorder" : "secondary reorder"}
      onClick={() => send({ type: "reorder", lines: [reorderPayload(line)] }, "Added to cart")}
    >
      <RotateCcw size={16} />
      {t("Buy again")}
    </button>
  );
}
