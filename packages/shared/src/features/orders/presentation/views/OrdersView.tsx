import { useLocale } from "@shop/core/i18n";
import { SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { useShopReload } from "@shop/shared/state/use_shop";
import { orderHistoryFilters } from "../../data/model/enums/order_scopes";
import { useStorefrontNavigation } from "../../../../presentation/navigation/storefront_navigation";
import { useOrdersScreen } from "../../state/use_orders_screen";
import { useOrdersStore } from "../../state/orders_store";
import { OrderCard } from "../widgets/OrderCard";
import "../styles/orders.css";

export function OrdersView() {
  const { t } = useLocale();
  const screen = useOrdersScreen();
  const reload = useShopReload();
  const { history, search, setHistory, setSearch } = useOrdersStore();
  const { openOrder, openScope } = useStorefrontNavigation();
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
  // A narrowed list that comes back empty is not the same as never having ordered.
  const narrowed = Boolean(query) || history !== "All";
  const empty = narrowed
    ? {
        title: t("No matching orders."),
        detail: t("Try another search or show every order."),
        action: {
          label: t("Show every order"),
          onClick: () => {
            setSearch("");
            setHistory("All");
          },
        },
      }
    : {
        title: t("You have not placed an order yet."),
        action: {
          label: t("Continue shopping"),
          onClick: () => openScope("Shop all"),
        },
      };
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
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading orders…")}>
            <SkeletonCards count={4} height={220} />
          </SkeletonGroup>
        }
        empty={visible.length === 0 ? empty : undefined}
        errorTitle={t("We could not load your orders.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
        <div className="history-grid">
          {visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              open={() => openOrder(order.id)}
            />
          ))}
        </div>
      </ScreenState>
    </div>
  );
}
