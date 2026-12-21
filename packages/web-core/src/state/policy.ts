/**
 * Where a piece of state may live, written down once.
 *
 * The failure this prevents: a filter that disappears on reload, an auth token
 * in localStorage, a card total read from the URL. Each row is a decision a
 * reviewer can point at, and `allowedHome` is the machine-checkable half.
 */
export type StateHome = "url" | "memory" | "session" | "local" | "indexeddb" | "server";

export type StateKind =
  | "filter"
  | "sort"
  | "page"
  | "search"
  | "modal"
  | "selection"
  | "formDraft"
  | "preference"
  | "serverData"
  | "optimisticValue"
  | "intentId"
  | "credentials"
  | "personalData";

export type StateRule = {
  home: StateHome;
  /** Homes this kind of state must never reach, whatever the convenience. */
  never?: StateHome[];
  why: string;
};

export const statePolicy: Record<StateKind, StateRule> = {
  filter: {
    home: "url",
    never: ["local", "indexeddb"],
    why: "A filtered catalogue must survive a reload and the back button, and it is shareable.",
  },
  sort: { home: "url", never: ["local"], why: "Sort is part of what the reader is looking at, so it travels with the link." },
  page: { home: "url", never: ["local"], why: "Page is where the reader is in the list; going back must land on the same page." },
  search: {
    home: "url",
    never: ["local"],
    why: "A query is shareable state. Debounce it in memory while typing, commit it to the URL when it settles.",
  },
  modal: { home: "memory", never: ["url", "local", "indexeddb"], why: "An open dialog is not a place; a link must not reopen it." },
  selection: { home: "memory", never: ["local", "indexeddb"], why: "A highlighted row is momentary." },
  formDraft: {
    home: "session",
    never: ["url", "indexeddb"],
    why: "A draft may hold personal data; it may live for the tab, never in a link and never on disk.",
  },
  preference: { home: "local", why: "Language, theme and density are the reader's, and they outlive a session." },
  serverData: {
    home: "indexeddb",
    never: ["url"],
    why: "A cached response is a copy of the server's answer, so it may be large and it must expire.",
  },
  optimisticValue: {
    home: "memory",
    never: ["local", "indexeddb", "url"],
    why: "An optimistic number is unconfirmed; persisting it survives a reload as a lie.",
  },
  intentId: {
    home: "session",
    never: ["url"],
    why: "One immutable id per attempt must survive a reload of the same tab, and must not be shareable.",
  },
  credentials: {
    home: "server",
    never: ["url", "memory", "local", "session", "indexeddb"],
    why: "Tokens and passwords belong in an HttpOnly cookie or a server session, never in reach of script.",
  },
  personalData: {
    home: "memory",
    never: ["url", "local", "indexeddb"],
    why: "An address or a phone number in a URL leaks through history, logs and screenshots.",
  },
};

export function allowedHome(kind: StateKind, home: StateHome): boolean {
  const rule = statePolicy[kind];
  if (rule.never?.includes(home)) return false;
  return rule.home === home;
}

/** Throws at development time, so the mistake surfaces where it was made. */
export function assertHome(kind: StateKind, home: StateHome): void {
  if (!allowedHome(kind, home)) {
    throw new Error(`web-core: ${kind} may not live in ${home} (${statePolicy[kind].why})`);
  }
}

/** The table as a document a reviewer can read without opening the source. */
export function policyTable(): { kind: StateKind; home: StateHome; never: StateHome[]; why: string }[] {
  return (Object.keys(statePolicy) as StateKind[]).map((kind) => ({
    kind,
    home: statePolicy[kind].home,
    never: statePolicy[kind].never ?? [],
    why: statePolicy[kind].why,
  }));
}
