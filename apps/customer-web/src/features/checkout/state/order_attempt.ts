import type { OrderRequest } from "../data/model/requests/order_request";

/**
 * One checkout attempt, and the key that makes its retries safe.
 *
 * The API replays an answer only when the key and the body both match, and refuses the key with a
 * different body. So the key belongs to the *attempt*, not to the request that happens to be
 * sending: pressing "try again" after a timeout has to send the same key with the same body, or
 * the shop gets a second order. A cart that changed in between is a different order, and it gets
 * a new key.
 */
export class OrderAttempt {
  private current: { key: string; body: string; request: OrderRequest } | null = null;

  constructor(private readonly mint: () => string = () => crypto.randomUUID()) {}

  /** The key and body to send for this request: the held one when it is the same attempt. */
  next(request: OrderRequest): { key: string; request: OrderRequest } {
    const body = JSON.stringify(request);
    if (this.current && this.current.body === body)
      return { key: this.current.key, request: this.current.request };
    this.current = { key: this.mint(), body, request };
    return { key: this.current.key, request };
  }

  /** Forgets the attempt, so the next order is a new one even if the body is identical. */
  reset(): void {
    this.current = null;
  }
}
