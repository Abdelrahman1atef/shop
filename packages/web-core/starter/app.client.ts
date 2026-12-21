import { createQueryCache } from "../src/cache/query_cache";
import { createLocalStoragePersistence } from "../src/cache/persistence";
import { createHttpClient } from "../src/http/client";
import { createIntentStore } from "../src/trust/intent";
import { createTelemetry } from "../src/telemetry/events";
import { config } from "./app.config";

/**
 * One place that builds the singletons, so a screen never constructs its own
 * client and two screens never disagree about the base URL or the cache.
 */
export const cache = createQueryCache({
  persistence: createLocalStoragePersistence(config.app.storagePrefix),
  defaultTtlMs: 60_000,
});

export const client = createHttpClient({
  config,
  onRequest: (event) => {
    if (event.failureCode) telemetry.track("request_failed", { path: event.path, code: event.failureCode });
  },
});

export const intents = createIntentStore({ namespace: `${config.app.storagePrefix}.intent` });

/** Consent is a product decision: this starter asks the host app for it. */
export const telemetry = createTelemetry({
  consent: () => Boolean((globalThis as { __analyticsConsent?: boolean }).__analyticsConsent),
  sink: (event) => {
    const beacon = (navigator as { sendBeacon?: (url: string, data: string) => boolean }).sendBeacon;
    if (!beacon) return;
    beacon("/telemetry", JSON.stringify(event));
  },
});
