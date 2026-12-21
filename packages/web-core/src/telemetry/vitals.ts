/**
 * Core Web Vitals, measured rather than estimated: LCP, INP and CLS, each rated
 * against the published thresholds, plus a reporter that can be wired to a
 * PerformanceObserver or fed by hand from a test.
 */
export type MetricName = "LCP" | "INP" | "CLS" | "TTFB" | "FCP";

export type MetricRating = "good" | "needs-improvement" | "poor";

export type Metric = { name: MetricName; value: number; rating: MetricRating; at: number };

/** [good upper bound, poor lower bound]; CLS is unitless. */
export const VITALS_THRESHOLDS: Record<MetricName, [number, number]> = {
  LCP: [2500, 4000],
  INP: [200, 500],
  CLS: [0.1, 0.25],
  TTFB: [800, 1800],
  FCP: [1800, 3000],
};

export function rateMetric(name: MetricName, value: number): MetricRating {
  const [good, poor] = VITALS_THRESHOLDS[name];
  if (value <= good) return "good";
  if (value <= poor) return "needs-improvement";
  return "poor";
}

export type VitalsReporter = {
  record(name: MetricName, value: number): Metric;
  report(): Metric[];
  worst(): Metric | undefined;
};

export function createVitalsReporter(
  options: { onMetric?: (metric: Metric) => void; now?: () => number } = {},
): VitalsReporter {
  const now = options.now ?? (() => Date.now());
  const metrics: Metric[] = [];
  return {
    record(name, value) {
      const metric: Metric = { name, value, rating: rateMetric(name, value), at: now() };
      metrics.push(metric);
      options.onMetric?.(metric);
      return metric;
    },
    report: () => [...metrics],
    worst() {
      const order: Record<MetricRating, number> = { good: 0, "needs-improvement": 1, poor: 2 };
      return [...metrics].sort((left, right) => order[right.rating] - order[left.rating])[0];
    },
  };
}

type ObserverEntryLike = { name?: string; value?: number; entryType?: string; hadRecentInput?: boolean };

export type ObserverLike = {
  observe(options: { type: string; buffered?: boolean }): void;
  disconnect(): void;
};

/**
 * Wires the vitals to a PerformanceObserver. Kept small and injectable so the
 * mapping can be tested without a browser, and so a project that already has a
 * library can use only the rating table.
 */
export function observeVitals(options: {
  createObserver: (callback: (entries: ObserverEntryLike[]) => void) => ObserverLike;
  reporter: VitalsReporter;
  types?: string[];
}): () => void {
  const types = options.types ?? ["largest-contentful-paint", "layout-shift", "event"];
  const map: Record<string, MetricName> = {
    "largest-contentful-paint": "LCP",
    "layout-shift": "CLS",
    event: "INP",
    "first-contentful-paint": "FCP",
  };
  let cls = 0;
  const observer = options.createObserver((entries) => {
    for (const entry of entries) {
      const name = map[entry.entryType ?? entry.name ?? ""];
      if (!name || entry.value === undefined) continue;
      if (name === "CLS") {
        if (entry.hadRecentInput) continue;
        cls += entry.value;
        options.reporter.record("CLS", Number(cls.toFixed(4)));
        continue;
      }
      options.reporter.record(name, entry.value);
    }
  });
  for (const type of types) observer.observe({ type, buffered: true });
  return () => observer.disconnect();
}
