import type { ImagePlan, ImageFormat, Size } from "./pipeline";
import { fitWithin } from "./pipeline";

export type ImageSource = { width: number; height: number; data: unknown };

export type EncodedVariant = {
  width: number;
  height: number;
  format: ImageFormat;
  bytes: number;
  data: unknown;
  url?: string;
};

/**
 * Encoding is an interface so the pipeline can be tested without a canvas, and
 * so a build step (sharp, a worker, a server) can be the encoder in production.
 */
export interface ImageEncoder {
  encode(source: ImageSource, target: Size & { format: ImageFormat; quality: number }): Promise<EncodedVariant>;
}

/**
 * Encodes the sizes the UI uses, once, at upload. Never upscales: a 400 px
 * source asked for a 1600 px variant produces one 400 px file, not a blurry
 * 1600 px one.
 */
export async function encodeVariants(source: ImageSource, plan: ImagePlan, encoder: ImageEncoder): Promise<EncodedVariant[]> {
  const sourceEdge = Math.max(source.width, source.height);
  const widths = plan.widths.filter((width) => width <= sourceEdge);
  const targets = widths.length > 0 ? widths : [sourceEdge];
  const variants: EncodedVariant[] = [];
  for (const width of targets) {
    const scale = width / source.width;
    const target = fitWithin({ width, height: Math.round(source.height * scale) }, plan.maxEdge);
    variants.push(await encoder.encode(source, { ...target, format: plan.format, quality: plan.quality }));
  }
  return variants;
}

type CanvasLike = {
  width: number;
  height: number;
  getContext(type: "2d"): { drawImage(image: unknown, x: number, y: number, width: number, height: number): void } | null;
  convertToBlob?(options: { type: string; quality?: number }): Promise<Blob>;
};

type CanvasFactory = (width: number, height: number) => CanvasLike | undefined;

/**
 * A browser encoder. It is optional on purpose: the pipeline is useful in a
 * build script, a test or a server render where there is no canvas at all, and
 * a missing canvas must be a clear failure, not a silent 0-byte image.
 */
export function createCanvasEncoder(options: { createCanvas?: CanvasFactory } = {}): ImageEncoder {
  const createCanvas =
    options.createCanvas ??
    ((width: number, height: number) => {
      const factory = (globalThis as unknown as { OffscreenCanvas?: new (w: number, h: number) => CanvasLike }).OffscreenCanvas;
      if (!factory) return undefined;
      return new factory(width, height);
    });

  return {
    async encode(source, target) {
      const canvas = createCanvas(target.width, target.height);
      if (!canvas) throw new Error("web-core: no canvas available for encoding; supply an encoder.");
      const context = canvas.getContext("2d");
      if (!context) throw new Error("web-core: canvas has no 2d context.");
      context.drawImage(source.data, 0, 0, target.width, target.height);
      const type = `image/${target.format}`;
      if (!canvas.convertToBlob) throw new Error("web-core: canvas cannot encode; supply an encoder.");
      const blob = await canvas.convertToBlob({ type, quality: target.quality });
      return { width: target.width, height: target.height, format: target.format, bytes: blob.size, data: blob, url: URL.createObjectURL?.(blob) };
    },
  };
}
