/**
 * Telemetry with two rules built in: nothing is sent without consent, and a
 * funnel step is counted once per session. A funnel that counts "begin
 * checkout" three times because a component re-rendered is worse than no funnel
 * at all.
 */
export type TelemetryEvent = {
  name: string;
  at: number;
  sessionId: string;
  props?: Record<string, unknown>;
};

export type TelemetryOptions = {
  sink: (event: TelemetryEvent) => void;
  /** Asked on every send, so a revoked consent stops the next event. */
  consent: () => boolean;
  now?: () => number;
  sessionId?: string;
  /** Repeat events with the same key inside this window are dropped. */
  dedupeWindowMs?: number;
};

export type TrackOptions = { dedupeKey?: string; once?: boolean };

export type Telemetry = {
  track(name: string, props?: Record<string, unknown>, options?: TrackOptions): boolean;
  funnel(step: string, props?: Record<string, unknown>): boolean;
  flush(): TelemetryEvent[];
  dropped(): number;
};

export function createTelemetry(options: TelemetryOptions): Telemetry {
  const now = options.now ?? (() => Date.now());
  const sessionId = options.sessionId ?? `s-${Math.floor(Math.random() * 1e9).toString(36)}`;
  const windowMs = options.dedupeWindowMs ?? 2_000;
  const lastSent = new Map<string, number>();
  const onceSeen = new Set<string>();
  const buffer: TelemetryEvent[] = [];
  let droppedCount = 0;

  function send(name: string, props: Record<string, unknown> | undefined, key: string): boolean {
    if (!options.consent()) {
      droppedCount += 1;
      return false;
    }
    const at = now();
    const previous = lastSent.get(key);
    if (previous !== undefined && at - previous < windowMs) {
      droppedCount += 1;
      return false;
    }
    lastSent.set(key, at);
    const event: TelemetryEvent = { name, at, sessionId, ...(props ? { props } : {}) };
    buffer.push(event);
    options.sink(event);
    return true;
  }

  return {
    track(name, props, trackOptions) {
      const key = trackOptions?.dedupeKey ?? name;
      if (trackOptions?.once) {
        if (onceSeen.has(key)) {
          droppedCount += 1;
          return false;
        }
        onceSeen.add(key);
      }
      return send(name, props, key);
    },
    funnel(step, props) {
      const key = `funnel:${step}`;
      if (onceSeen.has(key)) {
        droppedCount += 1;
        return false;
      }
      const sent = send(`funnel.${step}`, props, key);
      if (sent) onceSeen.add(key);
      return sent;
    },
    flush: () => [...buffer],
    dropped: () => droppedCount,
  };
}

/** The commerce funnel, named once so every screen reports the same steps. */
export const FUNNEL_STEPS = ["view_item", "add_to_cart", "begin_checkout", "purchase"] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];
