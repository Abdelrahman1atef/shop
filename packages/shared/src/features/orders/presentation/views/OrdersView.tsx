import { useLocale } from "@shop/core/i18n";
import { orderHistoryFilters } from "../../data/model/enums/order_scopes";
import { useStorefrontNavigation } from "../../../../presentation/navigation/storefront_navigation";
import { useOrdersScreen } from "../../state/use_orders_screen";
import { useOrdersStore } from "../../state/orders_store";
import { OrderCard } from "../widgets/OrderCard";
import "../styles/orders.css";

export function OrdersView() {
  const { t } = useLocale();
  const screen = useOrdersScreen();
  const { history, search, setHistory, setSearch } = useOrdersStore();
  const { openOrder } = useStorefrontNavigation();
  const orders = screen.status === "success" ? screen.orders : [];
  const query = search.trim().replace(/^#/, "").toLowerCase();
  const visible = orders
    .filter(
      (order) =>
        history === "All" ||
        (history === "Delivered"
          ? order.stage === "Delivered"
          : order.stage !== "Delivered"),
    )
    .filter((order) =>
      [order.id, ...order.items.flatMap((i) => [i.id, i.name, i.ar])]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  return (
    <div className="shopping-flow stack">
      <h1>{t("My orders")}</h1>
      <div className="between history-tools">
        <div className="inline">
          {orderHistoryFilters.map((stage) => (
            <button
              className="secondary"
              key={stage}
              aria-pressed={history === stage}
              onClick={() => setHistory(stage)}
            >
              {t(stage)}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label={t("Search orders")}
          placeholder={t("Search orders")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {screen.status === "loading" ? (
        <p className="muted empty" role="status">
          {t("Loading orders…")}
        </p>
      ) : screen.status === "error" ? (
        <p className="warning" role="alert">
          {t("We could not load your orders. Reload to try again.")}
        </p>
      ) : visible.length ? (
        <div className="history-grid">
          {visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              open={() => openOrder(order.id)}
            />
          ))}
        </div>
      ) : (
        <p className="purchase-panel muted">{t("No matching orders.")}</p>
      )}
    </div>
  );
}
