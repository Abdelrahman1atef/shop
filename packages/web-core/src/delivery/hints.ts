/**
 * Resource hints, written as a function so a route can ask for them and a test
 * can assert them without a browser.
 */
export type HintKind = "preconnect" | "dns-prefetch" | "prefetch" | "preload";

export type HintDocument = {
  createElement(tag: "link"): { rel: string; href: string; as?: string; crossOrigin?: string | null; setAttribute(name: string, value: string): void };
  head: { appendChild(node: unknown): void };
  querySelector(selector: string): unknown;
};

export function addHint(doc: HintDocument, kind: HintKind, href: string, options: { as?: string; crossOrigin?: boolean } = {}): boolean {
  const selector = `link[rel="${kind}"][href="${href}"]`;
  if (doc.querySelector(selector)) return false;
  const link = doc.createElement("link");
  link.rel = kind;
  link.href = href;
  if (options.as) link.as = options.as;
  if (options.crossOrigin) link.crossOrigin = "anonymous";
  doc.head.appendChild(link);
  return true;
}
