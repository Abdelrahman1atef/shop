import { describe, expect, it } from "vitest";
import { createTelemetry, FUNNEL_STEPS } from "../src/telemetry/events";
import { createVitalsReporter, observeVitals, rateMetric, VITALS_THRESHOLDS } from "../src/telemetry/vitals";

describe("telemetry", () => {
  it("sends nothing without consent, and says how much it dropped", () => {
    let allowed = false;
    const sent: string[] = [];
    const telemetry = createTelemetry({ consent: () => allowed, sink: (event) => sent.push(event.name) });
    expect(telemetry.track("view_item")).toBe(false);
    allowed = true;
    expect(telemetry.track("view_item")).toBe(true);
    expect(sent).toEqual(["view_item"]);
    expect(telemetry.dropped()).toBe(1);
  });

  it("drops a repeat of the same event inside the window", () => {
    let now = 0;
    const telemetry = createTelemetry({ consent: () => true, sink: () => {}, now: () => now });
    expect(telemetry.track("add_to_cart")).toBe(true);
    expect(telemetry.track("add_to_cart")).toBe(false);
    now = 5000;
    expect(telemetry.track("add_to_cart")).toBe(true);
  });

  it("counts a funnel step once per session", () => {
    const telemetry = createTelemetry({ consent: () => true, sink: () => {}, now: () => 0 });
    expect(telemetry.funnel("begin_checkout")).toBe(true);
    expect(telemetry.funnel("begin_checkout")).toBe(false);
    expect(telemetry.funnel("purchase")).toBe(true);
  });

  it("honours an explicit once flag across a long session", () => {
    let now = 0;
    const telemetry = createTelemetry({ consent: () => true, sink: () => {}, now: () => now });
    expect(telemetry.track("app_open", undefined, { once: true })).toBe(true);
    now = 60_000;
    expect(telemetry.track("app_open", undefined, { once: true })).toBe(false);
  });

  it("keeps the buffer it sent, so a test or a beacon can replay it", () => {
    const telemetry = createTelemetry({ consent: () => true, sink: () => {}, sessionId: "s-1", now: () => 1 });
    telemetry.track("view_item", { sku: "a" });
    expect(telemetry.flush()).toEqual([{ name: "view_item", at: 1, sessionId: "s-1", props: { sku: "a" } }]);
    expect(FUNNEL_STEPS).toContain("purchase");
  });
});

describe("web vitals", () => {
  it("rates each metric against the published thresholds", () => {
    expect(rateMetric("LCP", 2000)).toBe("good");
    expect(rateMetric("LCP", 3000)).toBe("needs-improvement");
    expect(rateMetric("LCP", 5000)).toBe("poor");
    expect(rateMetric("CLS", 0.05)).toBe("good");
    expect(rateMetric("INP", 600)).toBe("poor");
    expect(VITALS_THRESHOLDS.CLS).toEqual([0.1, 0.25]);
  });

  it("keeps the worst metric in view", () => {
    const reporter = createVitalsReporter({ now: () => 1 });
    reporter.record("LCP", 1200);
    reporter.record("INP", 900);
    expect(reporter.worst()?.name).toBe("INP");
    expect(reporter.report()).toHaveLength(2);
  });

  it("maps observer entries onto metrics and accumulates CLS, ignoring recent input", () => {
    let emit: ((entries: unknown[]) => void) | undefined;
    const observed: string[] = [];
    const reporter = createVitalsReporter({ now: () => 1 });
    const stop = observeVitals({
      reporter,
      createObserver: (callback) => {
        emit = callback as (entries: unknown[]) => void;
        return { observe: ({ type }) => observed.push(type), disconnect: () => observed.push("stop") };
      },
    });
    expect(observed).toEqual(["largest-contentful-paint", "layout-shift", "event"]);
    emit?.([
      { entryType: "largest-contentful-paint", value: 1800 },
      { entryType: "layout-shift", value: 0.05 },
      { entryType: "layout-shift", value: 0.4, hadRecentInput: true },
      { entryType: "event", value: 120 },
    ]);
    const report = reporter.report();
    expect(report.map((metric) => [metric.name, metric.value])).toEqual([
      ["LCP", 1800],
      ["CLS", 0.05],
      ["INP", 120],
    ]);
    stop();
    expect(observed).toContain("stop");
  });
});
