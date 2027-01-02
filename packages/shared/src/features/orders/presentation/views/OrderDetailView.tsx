import { useLocation, useParams } from "react-router";
import { useShop } from "../../../../state/use_shop";
import { CheckCircle2 } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { SkeletonGroup, SkeletonRows } from "@shop/core/ui";
import type { ScreenStatus } from "@shop/shared/presentation/widgets/ScreenState";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { useShopReload, useShopSnapshot } from "@shop/shared/state/use_shop";
import { useSession } from "@shop/shared/state/session";
import { ownsOrder } from "@shop/shared/domain/ownership";
import { useOrdersRepository } from "../../di/orders_di";
import { OrderDetailsSection } from "../sections/OrderDetailsSection";
import { useStorefrontNavigation } from "../../../../presentation/navigation/storefront_navigation";
import { useEffect, useRef } from "react";
import { useAsyncAnswer } from "../../state/use_async_answer";
import { suppliersFromOrder } from "../../state/order_suppliers";

export function OrderDetailView() {
  const { t } = useLocale();
  const { id = "" } = useParams();
  const repository = useOrdersRepository();
  const reload = useShopReload();
  const session = useShopSnapshot();
  const { openScope, openOrders } = useStorefrontNavigation();
  const customer = useSession("customer")?.phone;
  const location = useLocation();
  // Re-read the record when the session changes, so an action such as confirming receipt shows.
  // The API answers later than the demo store, so the answer is waited for rather than read
  // once: a promise that settles with nothing listening left the page loading forever.
  const answer = useAsyncAnswer(() => repository.order(id), [repository, id, session]);
  // The same union the feature screens build, assembled here because this view reads one record
  // through the repository rather than a list through a screen hook.
  const screen: ScreenStatus =
    answer === null
      ? { status: "loading" }
      : answer.isErr()
        ? { status: "error", failure: answer.error }
        : { status: "success" };
  const order = answer === null || answer.isErr() ? undefined : answer.value;
  /*
   * The sellers this order names, folded into the store's book: the page reads a shipment's
   * preparation time, return window and policy from the book, and a browser that has never
   * opened a product page holds none. Visiting a product first made the page right by accident.
   */
  const { send: sendToShop } = useShop();
  const folded = useRef("");
  useEffect(() => {
    if (!order || folded.current === order.id) return;
    const rows = suppliersFromOrder(order);
    if (!rows.length) return;
    folded.current = order.id;
    sendToShop({ type: "suppliers", rows }, "Order loaded");
  }, [order, sendToShop]);
  const placed = (location.state as { placed?: string } | null)?.placed;
  return (
    <div className="shopping-flow stack">
      <button className="text-link" onClick={openOrders}>
        {t("My orders")}
      </button>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading order…")}>
            <SkeletonRows count={3} />
          </SkeletonGroup>
        }
        empty={
          order
            ? undefined
            : {
                title: t("Order unavailable"),
                detail: t("This order is not in this browser's demo data."),
                action: {
                  label: t("My orders"),
                  onClick: openOrders,
                },
              }
        }
        errorTitle={t("We could not load this order.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
        {order && !ownsOrder(order, { phone: customer }) && (
          <p className="warning" role="alert">
            {t("This order belongs to another account.")}
          </p>
        )}
        {order && ownsOrder(order, { phone: customer }) && (
          <>
            {placed === order.id && (
              <div className="inline receipt-success" role="status">
                <CheckCircle2 />
                {t("Order placed")} #{order.number ?? order.id}
              </div>
            )}
            <h1>
              {t("Order")} #{order.number ?? order.id}
            </h1>
            <OrderDetailsSection order={order} buyAgain />
            <button className="text-link" onClick={() => openScope("Shop all")}>
              {t("Continue shopping")}
            </button>
          </>
        )}
      </ScreenState>
    </div>
  );
}
