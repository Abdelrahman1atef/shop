import { useEffect, useState } from "react";
import { Dialog } from "../../../../shared/presentation/widgets/AppDialog";
import { useLocale } from "../../../../core/i18n";
import { useShop } from "../../../../shared/state/use_shop";
import { orderStages } from "../../data/model/enums/order_scopes";
import { OrderCard } from "../widgets/OrderCard";
import { OrderDetailsSection } from "./OrderDetailsSection";

export function OrderBoardSection() {
  const { t } = useLocale();
  const { shop } = useShop();
  const [stage, choose] = useState<(typeof orderStages)[number]>("All");
  const [search, filter] = useState("");
  const [open, setOpen] = useState("");
  const query = search.trim().replace(/^#/, "").toLowerCase();
  const visible = shop.orders
    .filter((order) =>
      [
        order.id,
        order.delivery?.recipient,
        order.delivery?.phone,
        ...order.items.flatMap((i) => [i.name, i.ar]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    )
    .filter((order) => stage === "All" || order.stage === stage);
  const active = visible.find((order) => order.id === open);
  useEffect(() => {
    if (!active && open) setOpen("");
  }, [active, open]);
  return (
    <div className="order-board stack">
      <input
        type="search"
        value={search}
        onChange={(e) => filter(e.target.value)}
        aria-label={t("Search orders")}
        placeholder={t("Search orders")}
      />
      <div className="order-filters inline">
        {orderStages.map((option) => (
          <button
            key={option}
            aria-pressed={stage === option}
            onClick={() => choose(option)}
          >
            {t(option)}{" "}
            <span>
              {option === "All"
                ? shop.orders.length
                : shop.orders.filter((order) => order.stage === option).length}
            </span>
          </button>
        ))}
      </div>
      {visible.length ? (
        <div className="order-grid">
          {visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              manage
              open={() => setOpen(order.id)}
            />
          ))}
        </div>
      ) : (
        <p className="panel muted">{t("No orders at this stage.")}</p>
      )}
      {active && (
        <Dialog
          title={t("Order") + " #" + active.id}
          close={() => setOpen("")}
        >
          <OrderDetailsSection order={active} manage />
        </Dialog>
      )}
    </div>
  );
}
