import { wallClock } from "@shop/core/utils/dates";
import type { Supplier } from "./suppliers";

/**
 * When an order placed now actually leaves the seller, and when it reaches the buyer.
 *
 * A seller publishes a preparation time in days (`prepDays`). That is how long the work takes
 * once the order is in their hands, not a promise about the clock: an order placed after the
 * store's daily cut-off cannot be picked today, so it starts a day later. The cut-off is one
 * store-wide time of day, because it is the store's courier that collects, and both the
 * storefront's countdown and the catalogue's "arrives tomorrow" filter read it from here so the
 * two can never disagree.
 *
 * The one day on the road is the store's own published promise (`TRANSIT_DAYS`), the same for
 * every seller and every zone. It is written down as a promise rather than derived from anything,
 * because nothing in the order model records how long a delivery took: an order's dates are
 * stamped by staff, not measured from a courier.
 *
 * Days are calendar days, matching `shipsOn` in `order_service.ts`, which the order screens
 * already print.
 */
export const DISPATCH_CUTOFF_HOUR = 15;

/** The store's published delivery promise: one day on the road after the seller dispatches. */
export const TRANSIT_DAYS = 1;

/** The store trades on Cairo time, so its cut-off is a Cairo wall-clock time. */
const ZONE = "Africa/Cairo";
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const clock = (iso: string) => wallClock(iso, ZONE);

/** The calendar day a moment falls on in Cairo, as `YYYY-MM-DD`. */
export function cairoDay(iso: string): string {
  const fields = clock(iso);
  return `${fields.year}-${fields.month}-${fields.day}`;
}

/** The instant of a Cairo wall-clock hour on a Cairo day, daylight saving included. */
function cairoInstant(day: string, hour: number): number {
  const guess = Date.parse(
    `${day}T${String(hour).padStart(2, "0")}:00:00.000Z`,
  );
  if (!Number.isFinite(guess)) return Number.NaN;
  const shown = Number(clock(new Date(guess).toISOString()).hour);
  return guess + (hour - shown) * 60 * MINUTE;
}

/** The moment today's dispatch closes, for an order looked at at `now`. */
export function cutoffAt(now: string): number {
  return cairoInstant(cairoDay(now), DISPATCH_CUTOFF_HOUR);
}

/** Whether an order placed at `now` still catches today's dispatch. */
export function beforeCutoff(now: string): boolean {
  const at = Date.parse(now);
  const cutoff = cutoffAt(now);
  return Number.isFinite(at) && Number.isFinite(cutoff) && at < cutoff;
}

/** Whole minutes left before today's dispatch closes; zero once it has. */
export function minutesToCutoff(now: string): number {
  const at = Date.parse(now);
  const cutoff = cutoffAt(now);
  if (!Number.isFinite(at) || !Number.isFinite(cutoff)) return 0;
  return Math.max(0, Math.ceil((cutoff - at) / MINUTE));
}

/** The day an order placed at `from` leaves the seller: preparation time plus the cut-off. */
export function dispatchOn(
  from: string,
  supplier: Supplier | undefined,
): string | undefined {
  const start = Date.parse(from);
  if (!Number.isFinite(start)) return undefined;
  const days = (supplier?.prepDays ?? 1) + (beforeCutoff(from) ? 0 : 1);
  return new Date(start + days * DAY).toISOString();
}

/** The day that order reaches the buyer: the dispatch day plus the store's road promise. */
export function arrivalOn(
  from: string,
  supplier: Supplier | undefined,
): string | undefined {
  const dispatched = dispatchOn(from, supplier);
  if (!dispatched) return undefined;
  return new Date(Date.parse(dispatched) + TRANSIT_DAYS * DAY).toISOString();
}

/**
 * Whether an order placed at `now` would arrive tomorrow. This is the catalogue's "arrives
 * tomorrow" facet and the reason it is empty after the cut-off: nothing ordered after the
 * courier has been collected can be on the road before tomorrow.
 */
export function arrivesTomorrow(
  now: string,
  supplier: Supplier | undefined,
): boolean {
  const arrival = arrivalOn(now, supplier);
  if (!arrival) return false;
  const tomorrow = new Date(Date.parse(now) + DAY).toISOString();
  return cairoDay(arrival) === cairoDay(tomorrow);
}
