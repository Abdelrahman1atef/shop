import { ApiError } from "./envelope.js";

/**
 * A small attempt counter with a window, in process memory.
 *
 * dental-shop uses Laravel's cache for this; with one API process a Map is the same thing without
 * a dependency. It is deliberately honest about its limit: a second instance would not see the
 * first one's counts, so moving to more than one process means moving this behind the database or
 * a shared cache. The behaviour it buys today is the one that matters — a password guess costs
 * time and stops after a handful of tries.
 */
type Window = { count: number; resetAt: number };

const windows = new Map<string, Window>();

export type LimitResult = { allowed: boolean; retryAfterSeconds: number };

export function consume(key: string, max: number, windowSeconds: number): LimitResult {
  const now = Date.now();
  const existing = windows.get(key);
  if (!existing || existing.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, retryAfterSeconds: windowSeconds };
  }
  existing.count += 1;
  if (existing.count > max) {
    return { allowed: false, retryAfterSeconds: Math.ceil((existing.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSeconds: Math.ceil((existing.resetAt - now) / 1000) };
}

export function assertWithinLimit(key: string, max: number, windowSeconds: number): void {
  const result = consume(key, max, windowSeconds);
  if (!result.allowed) {
    const error = new ApiError("RATE_LIMITED", "Too many attempts. Try again shortly.");
    (error as ApiError & { retryAfterSeconds?: number }).retryAfterSeconds =
      result.retryAfterSeconds;
    throw error;
  }
}

/** Test hook: forget every counter, so one test cannot leak into the next. */
export function resetLimits(): void {
  windows.clear();
}
