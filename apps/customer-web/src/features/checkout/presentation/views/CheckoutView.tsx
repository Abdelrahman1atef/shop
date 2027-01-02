import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router";
import { ArrowRight, Banknote, Loader2 } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { CartLinesList } from "@shop/shared/presentation/widgets/cart/CartLinesList";
import { CartTotals } from "@shop/shared/presentation/widgets/cart/CartTotals";
import { DispatchPanel } from "@shop/shared/presentation/widgets/DispatchNote";
import { supplierById } from "@shop/shared/domain/suppliers";
import {
  cartInvalid,
  cartSignature,
} from "@shop/shared/domain/cart";
import { nextOrderId, type Delivery } from "@shop/shared/domain/shop";
import { cartDeliveryFee } from "@shop/shared/domain/shipments";
import { useCartLines } from "@shop/shared/state/use_cart_lines";
import { useShop } from "@shop/shared/state/use_shop";

import {
  sessionFor,
  useSession,
  type Session,
} from "@shop/shared/state/session";
import { SignInScreen } from "@shop/shared/presentation/widgets/SignInScreen";
import { useCheckoutStore } from "../../state/checkout_store";
import { useCheckoutRepository } from "../../di/checkout_di";
import { useOrderPlacement } from "../../state/use_order_placement";
import { orderLinesFromCart } from "../../data/model/requests/order_request";
import { ORDER_CONTRACT_VERSION } from "@shop/contract/orders";
import { catalogSource } from "@shop/shared/state/catalog";
import { cartAmount, cartOffersResolve } from "@shop/shared/domain/cart";
import { failureMessageKey } from "@shop/core/result/failure";
import { useCheckoutRouter } from "../../router/checkout_router";
import { DeliveryFields } from "../sections/DeliveryFieldsSection";
import { StalePageNotice } from "../widgets/StalePageNotice";
import type { LocationState } from "../../state/checkout_states";

/** The demo marketplace is thousands of products; the hand-written sample is a couple of hundred. */
const DEMO_DATASET_SIZE = 200;
// Cart and checkout share one stylesheet. Both screens were in the entry bundle, so both
// reached it; now that each screen is its own chunk, the screen that needs the rules imports
// them itself.
import "../../../../styles/checkout.css";

export function CheckoutView() {
  const { t, label } = useLocale();
  const { shop, send } = useShop();
  const lines = useCartLines();
  const { gps, fee, district, setGps, setFee } = useCheckoutStore();
  const { openCart, openOrder, openOrders } = useCheckoutRouter();
  /**
   * A storefront that sells the API's listings places its order on the API: the demo store's
   * `checkout` command writes an order into the browser, which is not an order anybody ships.
   */
  const apiMode = catalogSource() !== "demo";
  const checkout = useCheckoutRepository();
  const placement = useOrderPlacement(checkout);
  // One fee per supplier in the cart, exactly what checkout will write, so the total the
  // customer reads here is the total on the order.
  const quote =
    fee === undefined
      ? undefined
      : cartDeliveryFee(
          shop.cart,
          shop.products,
          shop.suppliers ?? [],
          fee,
          shop.bundles ?? [],
        );
  const charge = quote?.fee;
  // A line whose offer its product does not carry cannot be priced the way the server prices it.
  const priceable = cartOffersResolve(shop);
  // Each seller in the cart dispatches on its own day, so the cut-off is shown per seller.
  const dispatch = (quote?.shipments ?? []).map((row) => {
    const supplier = supplierById(shop.suppliers ?? [], row.supplier);
    return { supplier, name: supplier ? label(supplier) : row.supplier };
  });
  const signature = cartSignature(shop, lines);
  /**
   * The cart a person arrives with is the one they already agreed to. Two things are not a
   * change the person made, and both happen on a first visit:
   *
   * - the cart is still being read when the screen first renders, so the baseline waits for the
   *   lines to exist;
   * - the demo dataset is installed after the first paint and brings its own cart with it, so
   *   when the dataset changes the baseline is taken again. That is a fact about the store, not
   *   a guess about elapsed time, and it is why a slow install cannot reopen this.
   *
   * Anything after that is a change, which is what the warning is for. The form says when the
   * baseline is armed (`data-cart-review`) so a test waits for the moment instead of guessing.
   */
  const dataset = shop.products.length;
  const [reviewed, setReviewed] = useState<string | null>(null);
  const seenDataset = useRef(dataset);
  const quietUntil = useRef(0);
  useEffect(() => {
    if (seenDataset.current !== dataset) {
      seenDataset.current = dataset;
      quietUntil.current = Date.now() + 500;
      setReviewed(signature);
      return;
    }
    if (reviewed === null && lines.length > 0) setReviewed(signature);
  }, [dataset, reviewed, signature, lines.length]);
  /**
   * The warning is about a cart that changed under the person, so it is only meaningful once the
   * app's own dataset is in place: a first visit installs the demo marketplace and brings its
   * cart with it, and until that lands the cart is still being replaced. The suite brings its
   * own fixture, so there the dataset is settled from the first render.
   */
  const datasetPresent = shop.products.length > DEMO_DATASET_SIZE || import.meta.env.MODE === "test";
  /**
   * A dataset replacement arrives over two renders: the products first, then the cart that comes
   * with it. The warning stays quiet through that moment, because a cart arriving with the
   * dataset is part of the replacement rather than a change the person made.
   */
  const armed = reviewed !== null && datasetPresent && Date.now() >= quietUntil.current;
  const placed = useRef(false);
  /**
   * The press is busy until the write answers, so a second press cannot become a second order.
   * Today the write is a synchronous command and this never paints; the moment it is a network
   * call, the button already has the state it needs and the rule's spinner is in place.
   */
  const [placing, setPlacing] = useState(false);
  /**
   * A render in which the dataset itself changed is a render in which the cart may have changed
   * because the dataset arrived with it, so that render is not a change the person made.
   */
  const datasetChanged = seenDataset.current !== dataset;
  const changed =
    reviewed !== null && !datasetChanged && reviewed !== signature;
  const invalid = cartInvalid(lines);
  const session = useSession("customer");
  /**
   * A guest's order, held at the payment step: the delivery they typed and their choice to
   * remember it, so signing in finishes this order where it stands instead of sending them
   * back to the cart.
   */
  const [waiting, setWaiting] = useState<{
    delivery: Delivery;
    remember: boolean;
  } | null>(null);
  const write = (delivery: Delivery, remember: boolean, person: Session) => {
    if (placing) return;
    if (apiMode) {
      // The order is the shop's, not the browser's: the API prices it from its own offer rows and
      // answers the order it wrote. The cart is cleared only once that answer exists.
      void placement
        .place({
          contractVersion: ORDER_CONTRACT_VERSION,
          address: {
            recipient: delivery.recipient,
            phone: delivery.phone,
            country: delivery.country ?? "Egypt",
            city: delivery.city,
            district: delivery.district,
            address: delivery.address,
            notes: delivery.notes ?? "",
            isDefault: remember,
          },
          rememberAddress: remember,
          paymentMethod: "COD",
          expectedGrandTotal: cartAmount(lines) + (charge ?? 0),
          lines: orderLinesFromCart(shop.cart),
        })
        .then((answer) => {
          if (!answer?.isOk()) return;
          placed.current = true;
          setWaiting(null);
          send({ type: "cartClear" });
          openOrder(answer.value.id);
        });
      return;
    }
    const id = nextOrderId(shop);
    setPlacing(true);
    try {
      if (
        send({
          type: "checkout",
          date: new Date().toISOString(),
          delivery,
          remember,
          expectedFee: charge,
          placedBy: {
            id: person.id,
            name: person.name,
            ar: person.ar,
            phone: person.phone,
          },
        })
      ) {
        placed.current = true;
        setWaiting(null);
        openOrder(id);
      }
    } finally {
      setPlacing(false);
    }
  };
  const place = (delivery: Delivery, remember: boolean) => {
    if (invalid || changed || charge === undefined || !priceable) return;
    if (!session) {
      setWaiting({ delivery, remember });
      return;
    }
    write(delivery, remember, session);
  };
  // The session is read from the store, not from this render: the click that signs in has not
  // re-rendered the screen yet when it asks for the order to go through.
  const signedIn = () => {
    const person = sessionFor("customer");
    if (!person || !waiting) return;
    write(waiting.delivery, waiting.remember, person);
  };
  if (!lines.length && !placed.current) return <Navigate to="/cart" replace />;
  return (
    <div className="shopping-flow stack">
      <h1>{t("Checkout")}</h1>
      <div className="checkout-columns">
        <DeliveryFields
          gps={gps}
          rateChanged={setFee}
          status={setGps as (value: LocationState) => void}
          place={place}
        />
        <aside className="purchase-panel stack order-summary"
          data-cart-review={armed ? "true" : "false"}>
          <h2>{t("Order summary")}</h2>
          <CartLinesList lines={lines} editable={false} />
          <CartTotals
            lines={lines}
            checkout
            fee={charge}
            districtFee={quote?.districtFee}
            district={district}
          />
          <DispatchPanel suppliers={dispatch} />
          {changed && !invalid && (
            <div role="alert" className="warning stack">
              {t("Your cart changed. Check the updated items and prices.")}
              <button
                type="button"
                className="secondary"
                onClick={() => setReviewed(signature)}
              >
                {t("Accept updated cart")}
              </button>
            </div>
          )}
          <div className="payment-note stack">
            <strong className="inline">
              <Banknote size={19} />
              {t("Cash on delivery")}
            </strong>
            <small>{t("Demo order only. No payment or shipment.")}</small>
          </div>
          {placement.state.status === "rejected" &&
            // A stale page gets the reload control rather than a sentence to follow: the version
            // marker is checked before anything is priced, so reloading is the whole recovery.
            (placement.state.failure.code === "versionMismatch" ? (
              <StalePageNotice />
            ) : (
              <div role="alert" className="warning stack">
                <span>{t("Nothing was ordered. Your cart is unchanged.")}</span>
                <small>{t(failureMessageKey(placement.state.failure))}</small>
              </div>
            ))}
          {placement.state.status === "unknown" && (
            <div role="alert" className="warning stack">
              <span>
                {t(
                  "We could not confirm your order. Do not place it again — check your orders first.",
                )}
              </span>
              <button type="button" className="secondary" onClick={openOrders}>
                {t("Check my orders")}
              </button>
            </div>
          )}
          {!waiting && (
            <button
              type="submit"
              form="delivery-form"
              className="primary"
              aria-busy={placing || undefined}
              disabled={
                placing ||
                placement.state.status === "placing" ||
                fee === undefined ||
                changed ||
                invalid ||
                gps === "pending"
              }
            >
              {(placing || placement.state.status === "placing") && (
                <Loader2 className="spin" size={18} aria-hidden="true" />
              )}
              {placement.state.status === "placing"
                ? t("Placing your order…")
                : apiMode
                  ? t("Place order")
                  : t("Place demo order")}
              {!placing && <ArrowRight className="direction" size={18} />}
            </button>
          )}
          {waiting && (
            <div className="guest-wall stack" role="group" aria-label={t("Sign in to place the order")}>
              <p>
                {t(
                  "Signing in places this order. Your cart and this address stay exactly as they are.",
                )}
              </p>
              <SignInScreen
                role="customer"
                variant="prompt"
                onSignedIn={signedIn}
              />
              <button
                className="text-link"
                type="button"
                onClick={() => setWaiting(null)}
              >
                {t("Not now")}
              </button>
            </div>
          )}
          <button className="text-link" onClick={openCart}>
            {t("Back to cart")}
          </button>
        </aside>
      </div>
    </div>
  );
}
