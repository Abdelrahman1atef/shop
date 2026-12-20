import { useEffect, useState } from "react";
import { Dialog } from "../../../../presentation/widgets/AppDialog";
import { useLocale } from "@shop/core/i18n";
import { useShopReload } from "../../../../state/use_shop";
import type { Role } from "../../../../domain/shop";
import { SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { ScreenState } from "../../../../presentation/widgets/ScreenState";
import { useOrderBoardScreen } from "../../state/use_order_board_screen";
import {
  Pagination,
  usePageSize,
} from "../../../../presentation/widgets/Pagination";
import { orderStages } from "../../data/model/enums/order_scopes";
import { OrderCard } from "../widgets/OrderCard";
import { OrderDetailsSection } from "./OrderDetailsSection";

export function OrderBoardSection({ role = "admin" }: { role?: Role } = {}) {
  const { t } = useLocale();
  const reload = useShopReload();
  const [stage, choose] = useState<(typeof orderStages)[number]>("All");
  const [search, filter] = useState("");
  const [open, setOpen] = useState("");
  const [pageSize, setPageSize] = usePageSize("orders-board", 25);
  const [page, setPage] = useState(0);
  const screen = useOrderBoardScreen(role, {
    limit: pageSize,
    offset: page * pageSize,
    stage,
    search,
  });
  const query = search.trim();
  const visible = screen.status === "success" ? screen.orders : [];
  const total = screen.status === "success" ? screen.total : 0;
  // A new search or stage is a new result set, so it starts at the first page.
  useEffect(() => setPage(0), [query, stage]);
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
                ? total
                : visible.filter((order) => order.stage === option).length}
            </span>
          </button>
        ))}
      </div>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading orders…")}>
            <SkeletonCards count={4} height={220} />
          </SkeletonGroup>
        }
        empty={
          visible.length
            ? undefined
            : {
                title: t("No orders at this stage."),
                detail: query.trim()
                  ? t("Try another search or show every stage.")
                  : undefined,
                action:
                  query.trim() || stage !== "All"
                    ? {
                        label: t("Show every order"),
                        onClick: () => {
                          filter("");
                          choose("All");
                        },
                      }
                    : undefined,
              }
        }
        errorTitle={t("We could not load the orders.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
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
      </ScreenState>
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPage={setPage}
        onPageSize={(size) => {
          setPageSize(size);
          setPage(0);
        }}
        label={t("Order pages")}
      />
      {active && (
        <Dialog title={t("Order") + " #" + active.id} close={() => setOpen("")}>
          <OrderDetailsSection order={active} manage />
        </Dialog>
      )}
    </div>
  );
}
