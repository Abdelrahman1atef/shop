import { describe, expect, it } from "vitest";
import {
  canonicalSearch,
  createUrlState,
  historyModeFor,
  isDefaultState,
  readUrlState,
  writeUrlState,
  type HistoryLike,
  type UrlSpec,
} from "../src/url/url_state";

const spec: UrlSpec = {
  q: { kind: "string", default: "" },
  page: { kind: "int", default: 1 },
  sort: { kind: "enum", values: ["price", "new"], default: "new" },
  brand: { kind: "csv", default: [] },
  inStock: { kind: "bool", default: false },
};

describe("reading the URL", () => {
  it("parses each kind and falls back to the default", () => {
    const state = readUrlState("?q=brush&page=3&sort=price&brand=a,b&inStock=1", spec);
    expect(state).toEqual({ q: "brush", page: 3, sort: "price", brand: ["a", "b"], inStock: true });
    expect(readUrlState("", spec)).toEqual({ q: "", page: 1, sort: "new", brand: [], inStock: false });
  });

  it("drops a value outside the allowed set instead of trusting it", () => {
    expect(readUrlState("?sort=cheapest", spec).sort).toBe("new");
    expect(readUrlState("?page=abc", spec).page).toBe(1);
  });
});

describe("writing the URL", () => {
  it("drops a value equal to its default, so the link stays canonical", () => {
    const { search } = writeUrlState("", spec, { page: 1, sort: "new", q: "" });
    expect(search).toBe("");
  });

  it("keeps parameters it does not own", () => {
    const { search } = writeUrlState("?utm_source=tg&page=2", spec, { page: 3 });
    expect(search).toContain("utm_source=tg");
    expect(search).toContain("page=3");
  });

  it("produces one string for one state, whatever order the keys arrive in", () => {
    const a = canonicalSearch({ q: "brush", page: 2, brand: ["x", "y"] }, spec);
    const b = canonicalSearch({ brand: ["x", "y"], page: 2, q: "brush" }, spec);
    expect(a).toBe(b);
  });

  it("reports which keys actually changed", () => {
    const { changed } = writeUrlState("?page=1", spec, { page: 1, q: "brush" });
    expect(changed).toEqual(["q"]);
  });

  it("knows when a state is the default", () => {
    expect(isDefaultState(readUrlState("", spec), spec)).toBe(true);
    expect(isDefaultState(readUrlState("?page=2", spec), spec)).toBe(false);
  });
});

describe("history", () => {
  it("pushes a new place for a filter and replaces while typing", () => {
    expect(historyModeFor(["page"])).toBe("push");
    expect(historyModeFor(["brand"])).toBe("push");
    expect(historyModeFor(["q"])).toBe("replace");
    expect(historyModeFor([])).toBe("replace");
    expect(historyModeFor(["search"], { replaceKeys: ["search"] })).toBe("replace");
  });

  it("writes through the history adapter and answers on popstate", () => {
    const calls: { mode: string; url: string }[] = [];
    const location = { search: "", pathname: "/catalog", hash: "" };
    const history: HistoryLike = {
      location,
      pushState: (_data, _unused, url) => {
        calls.push({ mode: "push", url: String(url) });
        location.search = String(url).split("?")[1] ? `?${String(url).split("?")[1]}` : "";
      },
      replaceState: (_data, _unused, url) => {
        calls.push({ mode: "replace", url: String(url) });
      },
    };
    let listener: (() => void) | undefined;
    const adapter = createUrlState({
      spec,
      history,
      target: {
        addEventListener: (_type, handler) => (listener = handler),
        removeEventListener: () => (listener = undefined),
      },
    });
    const written = adapter.write({ page: 2 });
    expect(written.mode).toBe("push");
    expect(calls[0]?.url).toBe("/catalog?page=2");
    const seen: unknown[] = [];
    adapter.subscribe((state) => seen.push(state.page));
    listener?.();
    expect(seen).toEqual([2]);
  });
});
