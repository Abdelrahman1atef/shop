import type { HttpMethod } from "./transport";

/**
 * Retry policy, in one place so it cannot drift per feature:
 * idempotent requests only, and only for the two answers that mean "the server
 * is busy", plus a transport error with no status at all. A mutation is never
 * retried here: a repeated POST can create a second order, and only the caller
 * knows whether it holds an idempotency key.
 */
export function isIdempotent(method: HttpMethod): boolean {
  return method === "GET";
}

export function isRetryable(input: {
  method: HttpMethod;
  status?: number;
  retryStatuses: readonly number[];
  transportError: boolean;
}): boolean {
  if (!isIdempotent(input.method)) return false;
  if (input.transportError) return true;
  return input.status !== undefined && input.retryStatuses.includes(input.status);
}

/**
 * Retry-After wins when present (seconds or an HTTP date). Otherwise the wait
 * grows exponentially with a little jitter so a hundred clients do not retry in
 * the same millisecond.
 */
/**
 * A server that says "come back in 30 seconds" must be obeyed even when the
 * backoff ceiling is lower, so Retry-After is capped by its own ceiling rather
 * than by maxMs. Past that ceiling the caller is better off showing a failure
 * than holding a request open.
 */
export const RETRY_AFTER_CEILING_MS = 30_000;

export function retryDelayMs(input: {
  attempt: number;
  baseMs: number;
  maxMs: number;
  retryAfterMs?: number;
  random: () => number;
}): number {
  if (input.retryAfterMs !== undefined) return Math.min(input.retryAfterMs, RETRY_AFTER_CEILING_MS);
  const exponential = input.baseMs * 2 ** Math.max(0, input.attempt - 1);
  const jitter = input.random() * input.baseMs;
  return Math.min(exponential + jitter, input.maxMs);
}

/** Reads Retry-After as either delta-seconds or an HTTP date. */
export function parseRetryAfter(value: string | undefined, now: number): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - now);
}
