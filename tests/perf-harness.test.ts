// @vitest-environment node
import { describe, expect, it } from "vitest";
import { bundleSize, productUrl, table } from "../scripts/perf/measure.mjs";

/**
 * PERF-HARNESS: the harness is part of the deliverable, so the two places it can quietly lie are
 * pinned here: the URL it measures, and the table it prints.
 */
describe("PERF-HARNESS what it measures", () => {
  it("turns the card's own link into the route the harness navigates to", () => {
    expect(productUrl("http://localhost:5170", "ar", "/#/product/D101")).toBe(
      "http://localhost:5170/?lang=ar#/product/D101",
    );
    expect(productUrl("http://localhost:5170", "en", "#/product/D101/pack")).toBe(
      "http://localhost:5170/?lang=en#/product/D101/pack",
    );
    // A catalogue with no card still measures something rather than nothing.
    expect(productUrl("http://localhost:5170", "ar", null)).toBe(
      "http://localhost:5170/?lang=ar#/product/none",
    );
  });

  it("prints one row per run with the numbers the report quotes", () => {
    const text = table({
      scenarios: [
        {
          id: "catalogue",
          kind: "warm",
          language: "ar",
          viewport: "360",
          lcp: 1500,
          inp: 64,
          cls: 0.01,
          transferred: 2359296,
          byType: { Script: 819200, Image: 1421312 },
          clicked: ".catalog-heading__controls button",
        },
      ],
    });
    const [head, , row] = text.split("\n");
    expect(head).toContain("LCP");
    expect(head).toContain("CLS");
    expect(row).toContain("catalogue");
    expect(row).toContain("2304");
    expect(row).toContain("800");
  });

  it("reports the built files as bytes a host would send", () => {
    const size = bundleSize();
    expect(size.js.raw).toBeGreaterThanOrEqual(size.js.gzip);
    expect(size.js.raw).toBeGreaterThanOrEqual(size.js.brotli);
    expect(size.css.raw).toBeGreaterThanOrEqual(size.css.gzip);
  });
});
