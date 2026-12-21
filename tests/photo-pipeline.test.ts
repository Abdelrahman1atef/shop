import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dataUrlBytes,
  encodePhoto,
  fitEdge,
  isPhotoFile,
  photoLadder,
  photoQualities,
} from "@shop/shared/presentation/widgets/photo_encode";
import { photoSetSchema } from "@shop/core/validation/image";

const photoData = "data:image/webp;base64,ZmFrZQ==";

function stubBitmap(width = 1200, height = 900) {
  const close = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width, height, close }));
  return close;
}

function stubCanvas(toDataUrl: (quality?: number) => string) {
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage,
    clearRect: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  const dataUrl = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL");
  dataUrl.mockImplementation((_type?: string, quality?: number) => toDataUrl(quality));
  return { drawImage, dataUrl };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("PHOTO-PIPELINE sizes and budgets", () => {
  it("fits a photo inside an edge without changing its shape", () => {
    expect(fitEdge(1200, 900, 480)).toEqual({ width: 480, height: 360 });
    expect(fitEdge(900, 1200, 480)).toEqual({ width: 360, height: 480 });
    // A photo smaller than the box is never enlarged.
    expect(fitEdge(300, 200, 480)).toEqual({ width: 300, height: 200 });
    expect(fitEdge(3, 2, 1)).toEqual({ width: 1, height: 1 });
  });

  it("counts the bytes behind a data URL", () => {
    expect(dataUrlBytes("data:image/webp;base64,QUJD")).toBe(3);
    expect(dataUrlBytes("data:image/webp;base64,QUJDRA==")).toBe(4);
    expect(dataUrlBytes("not a data url")).toBe(0);
  });

  it("accepts the three formats a browser can decode and nothing else", () => {
    expect(isPhotoFile({ type: "image/jpeg", size: 1000 })).toBe(true);
    expect(isPhotoFile({ type: "image/webp", size: 1000 })).toBe(true);
    expect(isPhotoFile({ type: "image/svg+xml", size: 1000 })).toBe(false);
    expect(isPhotoFile({ type: "image/png", size: 0 })).toBe(false);
    expect(isPhotoFile({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).toBe(false);
  });

  it("keeps every size inside its own character budget", () => {
    // The full size is the one the record stores in `image`, which the domain caps at 240,000.
    expect(photoLadder[0].maxChars).toBeLessThan(240_000);
    for (const step of photoLadder)
      expect(step.maxChars).toBeGreaterThan(4_000);
    expect(photoLadder.map((step) => step.edge)).toEqual([1200, 480, 160]);
  });
});

describe("PHOTO-PIPELINE encode", () => {
  it("generates the three sizes and a placeholder from one decode", async () => {
    const close = stubBitmap(1200, 900);
    const { drawImage } = stubCanvas(() => photoData);
    const encoded = await encodePhoto(new File(["x"], "photo.png", { type: "image/png" }));

    expect(encoded.image).toBe(photoData);
    expect(photoSetSchema.safeParse(encoded.photos).success).toBe(true);
    expect(encoded.photos.width).toBe(1200);
    expect(encoded.photos.height).toBe(900);
    expect(encoded.photos.card.width).toBe(480);
    expect(encoded.photos.card.height).toBe(360);
    expect(encoded.photos.thumb.width).toBe(160);
    expect(encoded.photos.lqip).toBe(photoData);
    // One decode, four draws: full, card, thumb, placeholder.
    expect(drawImage).toHaveBeenCalledTimes(4);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("steps the quality down until a size fits instead of shipping it oversized", async () => {
    stubBitmap(1200, 900);
    // Anything at the top quality is too big for the card budget; a lower one fits.
    const { dataUrl } = stubCanvas((quality) =>
      (quality ?? 1) > 0.7 ? "data:image/webp;base64," + "A".repeat(60_000) : photoData,
    );
    const encoded = await encodePhoto(new File(["x"], "photo.png", { type: "image/png" }));
    expect(encoded.photos.card.src).toBe(photoData);
    const qualities = dataUrl.mock.calls.map((call) => call[1]);
    expect(qualities).toContain(0.82);
    expect(qualities).toContain(0.7);
  });

  it("refuses a file it cannot decode rather than storing it as it arrived", async () => {
    stubBitmap(1200, 900);
    stubCanvas(() => photoData);
    await expect(
      encodePhoto(new File(["<svg/>"], "x.svg", { type: "image/svg+xml" })),
    ).rejects.toThrow();
    await expect(
      encodePhoto(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.png", { type: "image/png" })),
    ).rejects.toThrow();
  });

  it("gives up when even the smallest quality will not fit", async () => {
    stubBitmap(1200, 900);
    stubCanvas(() => "data:image/webp;base64," + "A".repeat(300_000));
    await expect(
      encodePhoto(new File(["x"], "photo.png", { type: "image/png" })),
    ).rejects.toThrow();
  });
});
