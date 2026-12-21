import { failure, type Failure } from "../result/failure";
import { err, ok, type Result } from "../result/result";

/**
 * The client never decides what something costs.
 *
 * A preview may be shown beside the server's number, but the number that is
 * charged comes from the server, and a payload carrying a price the client
 * computed is a payload that invites a reader to edit it.
 */
export const PRICING_KEYS = [
  "price",
  "priceMinor",
  "unitPrice",
  "total",
  "totalMinor",
  "subtotal",
  "subtotalMinor",
  "discount",
  "discountMinor",
  "shipping",
  "shippingMinor",
  "tax",
  "taxMinor",
  "amount",
  "amountMinor",
] as const;

export function assertServerTotals(input: {
  serverTotalMinor: number;
  clientPreviewMinor?: number;
  toleranceMinor?: number;
}): Result<number, Failure> {
  if (!Number.isInteger(input.serverTotalMinor) || input.serverTotalMinor < 0) {
    return err(failure("validation", "The server total is not a valid amount."));
  }
  if (input.clientPreviewMinor === undefined) return ok(input.serverTotalMinor);
  const tolerance = input.toleranceMinor ?? 0;
  const drift = Math.abs(input.serverTotalMinor - input.clientPreviewMinor);
  if (drift > tolerance) {
    // Not something to shout at the reader about: it means the preview is out
    // of date and must be replaced by the server's number before confirming.
    return err(
      failure("conflict", "The server total differs from the preview.", {
        issues: [{ path: "total", message: "total.changed" }],
      }),
    );
  }
  return ok(input.serverTotalMinor);
}

function walk(value: unknown, visit: (key: string, path: string) => void, path = ""): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => walk(entry, visit, `${path}[${index}]`));
    return;
  }
  if (value === null || typeof value !== "object") return;
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    visit(key, path ? `${path}.${key}` : key);
    walk(entry, visit, path ? `${path}.${key}` : key);
  }
}

/** Finds pricing fields a client had no business sending. */
export function findClientPricing(payload: unknown, keys: readonly string[] = PRICING_KEYS): string[] {
  const found: string[] = [];
  walk(payload, (key, path) => {
    if (keys.includes(key)) found.push(path);
  });
  return found;
}

export function rejectClientPricing(
  payload: unknown,
  keys: readonly string[] = PRICING_KEYS,
): Result<unknown, Failure> {
  const found = findClientPricing(payload, keys);
  if (found.length === 0) return ok(payload);
  return err(
    failure("validation", `This payload carries client-side pricing: ${found.join(", ")}.`, {
      issues: found.map((path) => ({ path, message: "payload.clientPricing" })),
    }),
  );
}

/** Removes those fields instead, for a payload built by a shared form model. */
export function stripClientPricing<T>(payload: T, keys: readonly string[] = PRICING_KEYS): T {
  if (Array.isArray(payload)) return payload.map((entry) => stripClientPricing(entry, keys)) as unknown as T;
  if (payload === null || typeof payload !== "object") return payload;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if (keys.includes(key)) continue;
    out[key] = stripClientPricing(value, keys);
  }
  return out as T;
}
