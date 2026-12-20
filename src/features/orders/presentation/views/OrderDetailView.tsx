import { useLocation, useParams } from "react-router";
import { CheckCircle2 } from "lucide-react";
import { useLocale } from "../../../../core/i18n";
import { useOrdersRepository } from "../../di/orders_di";
import { useOrdersRouter } from "../../router/orders_router";
import { OrderDetailsSection } from "../sections/OrderDetailsSection";
import { useCatalogRouter } from "../../../catalog/router/catalog_router";
import { useShop } from "../../../../shared/state/use_shop";

export function OrderDetailView() {
  const { t } = useLocale();
  const { id = "" } = useParams();
  const repository = useOrdersRepository();
  const { openOrders } = useOrdersRouter();
  const { openScope } = useCatalogRouter();
  const { shop } = useShop();
  const location = useLocation();
  const answer = repository.order(id);
  const order = answer instanceof Promise || answer.isErr() ? undefined : answer.value;
  const placed = (location.state as { placed?: string } | null)?.placed;
  void shop;
  return (
    <div className="shopping-flow stack">
      <button className="text-link" onClick={openOrders}>
        {t("My orders")}
      </button>
      {order ? (
        <>
          {placed === order.id && (
            <div className="inline receipt-success" role="status">
              <CheckCircle2 />
              {t("Order placed")} #{order.id}
            </div>
          )}
          <h1>
            {t("Order")} #{order.id}
          </h1>
          <OrderDetailsSection order={order} />
          <button className="text-link" onClick={() => openScope("Shop all")}>
            {t("Continue shopping")}
          </button>
        </>
      ) : (
        <h1>{t("Order unavailable")}</h1>
      )}
    </div>
  );
}
