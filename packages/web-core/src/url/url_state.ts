/**
 * URL as state.
 *
 * A filter, a sort and a page number are what the reader is looking at, so they
 * belong in the address bar: reload keeps them, the back button works, and the
 * link can be shared. This module is the only place that reads or writes them,
 * and it never drops a parameter it does not own.
 */
export type ParamValue = string | number | boolean | string[] | undefined;

export type ParamKind = "string" | "int" | "bool" | "csv" | "enum";

export type ParamSpec = {
  kind?: ParamKind;
  default?: ParamValue;
  /** Allowed values for `enum`; anything else falls back to the default. */
  values?: readonly string[];
  /** Query key, when it differs from the state key. */
  param?: string;
};

export type UrlSpec = Record<string, ParamSpec>;
export type UrlState = Record<string, ParamValue>;

export type HistoryMode = "push" | "replace";

function parseOne(spec: ParamSpec, raw: string): ParamValue {
  const kind = spec.kind ?? "string";
  if (kind === "int") {
    const value = Number(raw);
    return Number.isFinite(value) ? Math.trunc(value) : spec.default;
  }
  if (kind === "bool") return raw === "1" || raw === "true";
  if (kind === "csv") return raw === "" ? [] : raw.split(",").filter(Boolean);
  if (kind === "enum") return spec.values?.includes(raw) ? raw : spec.default;
  return raw;
}

export function readUrlState(search: string, spec: UrlSpec): UrlState {
  const params = new URLSearchParams(search);
  const state: UrlState = {};
  for (const [key, paramSpec] of Object.entries(spec)) {
    const name = paramSpec.param ?? key;
    const raw = params.get(name);
    if (raw === null) {
      state[key] = paramSpec.default;
      continue;
    }
    state[key] = parseOne(paramSpec, raw);
  }
  return state;
}

function serializeOne(value: ParamValue): string | undefined {
  if (value === undefined) return undefined;
  if (Array.isArray(value)) return value.length === 0 ? undefined : value.join(",");
  if (typeof value === "boolean") return value ? "1" : "0";
  const text = String(value);
  return text === "" ? undefined : text;
}

function sameValue(left: ParamValue, right: ParamValue): boolean {
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((entry, index) => entry === right[index]);
  }
  return left === right;
}

/**
 * Writes only the keys in the spec, keeps every other parameter exactly where
 * it was, drops a value that equals its default so the URL stays canonical, and
 * sorts the spec's own keys so two equal states produce one string.
 */
export function writeUrlState(search: string, spec: UrlSpec, patch: UrlState): { search: string; changed: string[] } {
  const params = new URLSearchParams(search);
  const current = readUrlState(search, spec);
  const changed: string[] = [];
  for (const [key, paramSpec] of Object.entries(spec)) {
    if (!(key in patch)) continue;
    const next = patch[key];
    if (!sameValue(current[key], next)) changed.push(key);
    const name = paramSpec.param ?? key;
    const serialized = serializeOne(next);
    const isDefault = sameValue(next, paramSpec.default);
    if (serialized === undefined || isDefault) params.delete(name);
    else params.set(name, serialized);
  }
  const owned = new Set(Object.entries(spec).map(([key, value]) => value.param ?? key));
  const tail = [...params.entries()]
    .filter(([name]) => !owned.has(name))
    .sort(([left], [right]) => left.localeCompare(right));
  const head = [...params.entries()]
    .filter(([name]) => owned.has(name))
    .sort(([left], [right]) => left.localeCompare(right));
  const ordered = new URLSearchParams();
  for (const [name, value] of [...tail, ...head]) ordered.set(name, value);
  const text = ordered.toString();
  return { search: text ? `?${text}` : "", changed };
}

export function isDefaultState(state: UrlState, spec: UrlSpec): boolean {
  return Object.entries(spec).every(([key, paramSpec]) => sameValue(state[key], paramSpec.default));
}

/** A canonical link for a state, useful for share buttons and for tests. */
export function canonicalSearch(state: UrlState, spec: UrlSpec): string {
  return writeUrlState("", spec, state).search;
}

export type HistoryLike = {
  location: { search: string; pathname: string; hash: string };
  pushState(data: unknown, unused: string, url?: string): void;
  replaceState(data: unknown, unused: string, url?: string): void;
};

export type HistoryRules = {
  /** Keys whose change should replace the entry instead of adding one. */
  replaceKeys?: string[];
};

/**
 * The default rule: a filter, a sort or a page is a new place (push), while
 * typing in a search box is the same place being refined (replace), so the back
 * button does not walk back through every keystroke.
 */
export function historyModeFor(changed: readonly string[], rules: HistoryRules = {}): HistoryMode {
  const replace = new Set(rules.replaceKeys ?? ["search", "q"]);
  if (changed.length === 0) return "replace";
  return changed.every((key) => replace.has(key)) ? "replace" : "push";
}

export type UrlStateAdapter = {
  read(): UrlState;
  write(patch: UrlState, mode?: HistoryMode): { search: string; changed: string[]; mode: HistoryMode };
  subscribe(listener: (state: UrlState) => void): () => void;
};

export function createUrlState(options: {
  spec: UrlSpec;
  history: HistoryLike;
  rules?: HistoryRules;
  /** A window-like object, injectable so the adapter can be tested. */
  target?: { addEventListener(type: "popstate", listener: () => void): void; removeEventListener(type: "popstate", listener: () => void): void };
}): UrlStateAdapter {
  const { spec, history } = options;
  const target = options.target;
  return {
    read: () => readUrlState(history.location.search, spec),
    write(patch, mode) {
      const result = writeUrlState(history.location.search, spec, patch);
      const chosen = mode ?? historyModeFor(result.changed, options.rules);
      const url = `${history.location.pathname}${result.search}${history.location.hash}`;
      if (chosen === "push") history.pushState(null, "", url);
      else history.replaceState(null, "", url);
      return { ...result, mode: chosen };
    },
    subscribe(listener) {
      if (!target) return () => {};
      const handler = () => listener(readUrlState(history.location.search, spec));
      target.addEventListener("popstate", handler);
      return () => target.removeEventListener("popstate", handler);
    },
  };
}
