import { useCallback, useRef, useState } from "react";
import { err, type Result } from "@shop/core/result/result";
import { toFailure } from "@shop/core/result/error_handler";
import type { Failure } from "@shop/core/result/failure";
import type { CheckoutRepository } from "../data/repo/checkout_repository";
import type { PlacedOrder } from "../data/model/responses/placed_order";
import type { OrderRequest } from "../data/model/requests/order_request";
import { outcomeOf } from "../data/model/requests/order_request";
import { OrderAttempt } from "./order_attempt";

export type PlacementState =
  | { status: "idle" }
  | { status: "placing" }
  | { status: "placed"; order: PlacedOrder }
  | { status: "rejected"; failure: Failure }
  | { status: "unknown"; failure: Failure };

/**
 * Placing one order, with the three rules that keep a buyer from paying twice.
 *
 * 1. **The guard is on the action, not on the button.** A button's disabled state is a render;
 *    two clicks in the same tick both reach the handler before React has painted. The ref below
 *    is set synchronously, so the second call returns before it can mint anything.
 * 2. **The key belongs to the attempt.** `OrderAttempt` holds the key and the exact body, so a
 *    retry after a timeout re-sends both and the API replays instead of placing a second order.
 * 3. **The busy state ends on every path.** Success, refusal, unknown and a thrown error all
 *    clear the guard in `finally`, so a screen can never be stuck on "placing your order" with
 *    an order already placed.
 */
export function useOrderPlacement(repository: CheckoutRepository) {
  const attempt = useRef<OrderAttempt | null>(null);
  const inFlight = useRef(false);
  const [state, setState] = useState<PlacementState>({ status: "idle" });

  const place = useCallback(
    async (request: OrderRequest): Promise<Result<PlacedOrder, Failure> | undefined> => {
      // Set synchronously: the second press in the same tick never gets past this line.
      if (inFlight.current) return undefined;
      inFlight.current = true;
      attempt.current ??= new OrderAttempt();
      const { key, request: body } = attempt.current.next(request);
      setState({ status: "placing" });
      try {
        const answer = repository.place(body, key);
        const settled = answer instanceof Promise ? await answer : answer;
        if (settled.isOk()) {
          // The attempt is done: the next order, even an identical one, needs a new key.
          attempt.current.reset();
          setState({ status: "placed", order: settled.value });
          return settled;
        }
        const outcome = outcomeOf(settled.error);
        setState(
          outcome.kind === "rejected"
            ? { status: "rejected", failure: settled.error }
            : { status: "unknown", failure: settled.error },
        );
        return settled;
      } catch (error) {
        // A throw is an unknown outcome too: the request may have reached the shop.
        const problem = toFailure(error);
        setState({ status: "unknown", failure: problem });
        return err(problem);
      } finally {
        inFlight.current = false;
      }
    },
    [repository],
  );

  return { state, place };
}
