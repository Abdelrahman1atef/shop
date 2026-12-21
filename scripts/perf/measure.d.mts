/**
 * Types for the harness, so the suite can import its pure helpers without running a measurement.
 */
export type Scenario = {
  id: string;
  kind: string;
  language: string;
  viewport: string;
  lcp: number;
  inp: number;
  cls: number;
  transferred: number;
  byType: Record<string, number>;
  clicked?: string | null;
  shifts?: unknown[];
};

export type Size = { raw: number; gzip: number; brotli: number; files: number };

export function table(result: { scenarios: Scenario[] }): string;
export function productUrl(origin: string, language: string, href: string | null): string;
export function bundleSize(): {
  assets: { app: string; file: string; kind: string; raw: number; gzip: number; brotli: number }[];
  js: Size;
  css: Size;
};
