// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { createRouteLoaders, rememberModule } from "../src/delivery/split";
import { delegatePrefetch, onIntent } from "../src/delivery/prefetch";
import { addHint, type HintDocument } from "../src/delivery/hints";

describe("module splitting", () => {
  it("downloads a module once, however many times it is asked for", async () => {
    let loads = 0;
    const loader = rememberModule(async () => {
      loads += 1;
      return { default: "route" };
    });
    const [first, second] = await Promise.all([loader.load(), loader.load()]);
    expect(loads).toBe(1);
    expect(first).toBe(second);
    expect(loader.loaded()).toBe(true);
  });

  it("counts a prefetch as the download, so opening the route costs nothing", async () => {
    let loads = 0;
    const loader = rememberModule(async () => {
      loads += 1;
      return { default: 1 };
    });
    loader.prefetch();
    await loader.load();
    expect(loads).toBe(1);
  });

  it("forgets a failed prefetch so the real navigation can try again", async () => {
    let attempt = 0;
    const loader = rememberModule(async () => {
      attempt += 1;
      if (attempt === 1) throw new Error("offline");
      return { default: "ok" };
    });
    loader.prefetch();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await expect(loader.load()).resolves.toEqual({ default: "ok" });
  });

  it("keeps the admin route out of the storefront until it is opened", async () => {
    const loaded: string[] = [];
    const routes = createRouteLoaders({
      storefront: async () => {
        loaded.push("storefront");
        return { default: "shop" };
      },
      admin: async () => {
        loaded.push("admin");
        return { default: "admin" };
      },
    });
    await routes.load("storefront");
    expect(loaded).toEqual(["storefront"]);
    routes.prefetch("admin");
    expect(loaded).toEqual(["storefront", "admin"]);
    expect(routes.prefetched()).toContain("admin");
  });
});

describe("prefetch on intent", () => {
  it("fetches when the pointer lands, not when the page loads", async () => {
    vi.useFakeTimers();
    const element = document.createElement("a");
    const run = vi.fn();
    onIntent(element, run, { delayMs: 50 });
    expect(run).not.toHaveBeenCalled();
    element.dispatchEvent(new Event("pointerenter"));
    vi.advanceTimersByTime(49);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
    element.dispatchEvent(new Event("focusin"));
    vi.advanceTimersByTime(100);
    expect(run).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("respects the reader's data saver", () => {
    vi.useFakeTimers();
    const element = document.createElement("a");
    const run = vi.fn();
    onIntent(element, run, { delayMs: 10, saveData: () => true });
    element.dispatchEvent(new Event("pointerenter"));
    vi.advanceTimersByTime(50);
    expect(run).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("can be stopped before it fires", () => {
    vi.useFakeTimers();
    const element = document.createElement("a");
    const run = vi.fn();
    const stop = onIntent(element, run, { delayMs: 10 });
    stop();
    element.dispatchEvent(new Event("pointerenter"));
    vi.advanceTimersByTime(50);
    expect(run).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("prefetches the link a growing list renders, through one listener", () => {
    vi.useFakeTimers();
    const container = document.createElement("ul");
    const list = document.createElement("li");
    const link = document.createElement("a");
    link.setAttribute("data-prefetch", "/product/12");
    list.appendChild(link);
    container.appendChild(list);
    const run = vi.fn();
    delegatePrefetch({ container, attribute: "data-prefetch", run, delayMs: 10 });
    link.dispatchEvent(new Event("pointerenter", { bubbles: true }));
    vi.advanceTimersByTime(20);
    expect(run).toHaveBeenCalledWith("/product/12");
    vi.useRealTimers();
  });
});

describe("resource hints", () => {
  it("adds a hint once and skips a duplicate", () => {
    const links: { rel: string; href: string; as?: string }[] = [];
    const doc: HintDocument = {
      createElement: () => ({ rel: "", href: "", setAttribute: () => {} }),
      head: { appendChild: (node) => links.push(node as { rel: string; href: string }) },
      querySelector: (selector) => links.find((link) => selector.includes(link.href)) ?? null,
    };
    expect(addHint(doc, "preconnect", "https://cdn.test", { crossOrigin: true })).toBe(true);
    expect(addHint(doc, "preconnect", "https://cdn.test")).toBe(false);
    expect(links).toHaveLength(1);
  });
});
