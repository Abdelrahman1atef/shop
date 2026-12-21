import { describe, expect, it } from "vitest";
import {
  createPlan,
  fitWithin,
  formatBytes,
  sizes,
  srcSet,
  totalBytes,
  variantWidths,
} from "../src/images/pipeline";
import { encodeVariants, type ImageEncoder } from "../src/images/encode";
import { imageAttributes, reserveBox, solidPlaceholder } from "../src/images/element";

describe("image plan", () => {
  it("caps the long edge and keeps the aspect ratio", () => {
    expect(fitWithin({ width: 4000, height: 3000 }, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin({ width: 3000, height: 4000 }, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin({ width: 800, height: 600 }, 1600)).toEqual({ width: 800, height: 600 });
  });

  it("never asks for a width above the cap, and never repeats one", () => {
    expect(variantWidths(1600, [100, 480, 480, 2000])).toEqual([100, 480, 1600]);
  });

  it("builds a plan whose sizes are ascending and inside the cap", () => {
    const plan = createPlan({ maxEdge: 1600 });
    expect(plan.widths).toEqual([160, 480, 960, 1600]);
    expect(plan.format).toBe("webp");
    expect(plan.quality).toBeCloseTo(0.8);
  });

  it("writes srcset and sizes the browser can act on", () => {
    const descriptor = [
      { url: "/a-160.webp", width: 160 },
      { url: "/a-960.webp", width: 960 },
    ];
    expect(srcSet(descriptor)).toBe("/a-160.webp 160w, /a-960.webp 960w");
    expect(sizes([{ maxWidth: 640, viewportFraction: 1 }, { maxWidth: 1440, viewportFraction: 0.5, maxSlotPx: 720 }])).toBe(
      "(max-width: 640px) 100vw, (max-width: 1440px) 50vw, 720px",
    );
  });
});

describe("encoding", () => {
  it("produces exactly the planned sizes, and never upscales", async () => {
    const seen: { width: number; height: number }[] = [];
    const encoder: ImageEncoder = {
      async encode(_source, target) {
        seen.push({ width: target.width, height: target.height });
        return { width: target.width, height: target.height, format: target.format, bytes: target.width * 10, data: null };
      },
    };
    const variants = await encodeVariants({ width: 1200, height: 800, data: null }, createPlan({ maxEdge: 1600 }), encoder);
    expect(seen).toEqual([
      { width: 160, height: 107 },
      { width: 480, height: 320 },
      { width: 960, height: 640 },
    ]);
    expect(totalBytes(variants)).toBe(16_000);
  });

  it("falls back to the source size when the source is smaller than every step", async () => {
    const encoder: ImageEncoder = {
      async encode(_source, target) {
        return { width: target.width, height: target.height, format: target.format, bytes: 100, data: null };
      },
    };
    const variants = await encodeVariants({ width: 120, height: 90, data: null }, createPlan(), encoder);
    expect(variants).toHaveLength(1);
    expect(variants[0]?.width).toBe(120);
  });

  it("says so when there is no canvas instead of returning an empty image", async () => {
    const { createCanvasEncoder } = await import("../src/images/encode");
    const encoder = createCanvasEncoder({ createCanvas: () => undefined });
    await expect(
      encoder.encode({ width: 10, height: 10, data: null }, { width: 10, height: 10, format: "webp", quality: 0.8 }),
    ).rejects.toThrow(/no canvas/);
  });

  it("formats bytes for a report", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(3 * 1024 * 1024)).toBe("3.00 MB");
  });
});

describe("element attributes", () => {
  it("reserves the box and defers below-the-fold work", () => {
    const attributes = imageAttributes({ src: "/a.webp", width: 400, height: 300 });
    expect(attributes).toMatchObject({
      width: 400,
      height: 300,
      loading: "lazy",
      decoding: "async",
      fetchPriority: "low",
    });
  });

  it("loads the hero eagerly and at high priority", () => {
    const attributes = imageAttributes({
      src: "/hero.webp",
      width: 1600,
      height: 900,
      aboveFold: true,
      variants: [{ url: "/hero-960.webp", width: 960 }],
      sizes: "(max-width: 640px) 100vw, 50vw",
      placeholderColor: "#eee",
    });
    expect(attributes.loading).toBe("eager");
    expect(attributes.fetchPriority).toBe("high");
    expect(attributes.srcSet).toBe("/hero-960.webp 960w");
    expect(attributes.sizes).toBe("(max-width: 640px) 100vw, 50vw");
    expect(attributes.style).toEqual({ backgroundColor: "#eee" });
  });

  it("keeps a positive width and height even for a broken ratio", () => {
    expect(reserveBox(400, 0)).toEqual({ width: 400, height: 40000 });
    const attributes = imageAttributes({ src: "/a.webp", width: 0, height: -4 });
    expect(attributes.width).toBe(1);
    expect(attributes.height).toBe(1);
  });

  it("builds a placeholder that costs bytes, not a request", () => {
    const uri = solidPlaceholder("#ffffff");
    expect(uri.startsWith("data:image/svg+xml")).toBe(true);
    expect(uri.length).toBeLessThan(220);
  });
});
