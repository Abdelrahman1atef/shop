import { PackageCheck, Truck } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../../state/use_shop";
import { nextStage, type Order } from "../../../../domain/shop";

export function AdvanceOrderButton({ order }: { order: Order }) {
  const { send } = useShop();
  const { t } = useLocale();
  const next = nextStage(order.stage);
  return next ? (
    <button
      className="secondary"
      onClick={() =>
        send(
          {
            type: "advance",
            role: "admin",
            id: order.id,
            stage: order.stage,
            date: new Date().toISOString(),
          },
          "Order updated",
        )
      }
    >
      {next === "Shipped" ? <Truck size={18} /> : <PackageCheck size={18} />}
      {t(next === "Shipped" ? "Mark as shipped" : "Mark as delivered")}
    </button>
  ) : null;
}
