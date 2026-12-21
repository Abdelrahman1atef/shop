import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router";
import { ArrowRight, Banknote } from "lucide-react";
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
import { useCheckoutRouter } from "../../router/checkout_router";
import { DeliveryFields } from "../sections/DeliveryFieldsSection";
import type { LocationState } from "../../state/checkout_states";
// Cart and checkout share one stylesheet. Both screens were in the entry bundle, so both
// reached it; now that each screen is its own chunk, the screen that needs the rules imports
// them itself.
import "../../../../styles/checkout.css";

export function CheckoutView() {
  const { t, label } = useLocale();
  const { shop, send } = useShop();
  const lines = useCartLines();
  const { gps, fee, setGps, setFee } = useCheckoutStore();
  const { openCart, openOrder } = useCheckoutRouter();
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
  // Each seller in the cart dispatches on its own day, so the cut-off is shown per seller.
  const dispatch = (quote?.shipments ?? []).map((row) => {
    const supplier = supplierById(shop.suppliers ?? [], row.supplier);
    return { supplier, name: supplier ? label(supplier) : row.supplier };
  });
  const signature = cartSignature(shop, lines);
  /**
   * The cart a person arrives with is the one they already agreed to. The baseline is taken
   * once the screen has been quiet for a moment rather than on the first render: a first visit
   * hydrates the saved snapshot, reads the delivery zones and installs the demo dataset, and
   * each of those changes the cart. Comparing against the first of them told every first
   * visitor their cart had changed, with the order button disabled behind the warning.
   *
   * A change after the screen settles is still caught, which is the case this is for. The form
   * says when the baseline is armed (`data-cart-review`), so a test can wait for that moment
   * instead of guessing at it.
   */
  const [reviewed, setReviewed] = useState<string | null>(null);
  useEffect(() => {
    if (reviewed !== null) return;
    const id = setTimeout(() => setReviewed(signature), 1200);
    return () => clearTimeout(id);
  }, [reviewed, signature]);
  const armed = reviewed !== null;
  const placed = useRef(false);
  const changed = reviewed !== null && reviewed !== signature;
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
    const id = nextOrderId(shop);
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
  };
  const place = (delivery: Delivery, remember: boolean) => {
    if (invalid || changed || charge === undefined) return;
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
          <CartTotals lines={lines} checkout fee={charge} />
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
          {!waiting && (
            <button
              type="submit"
              form="delivery-form"
              className="primary"
              disabled={
                fee === undefined || changed || invalid || gps === "pending"
              }
            >
              {t("Place demo order")}
              <ArrowRight className="direction" size={18} />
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
