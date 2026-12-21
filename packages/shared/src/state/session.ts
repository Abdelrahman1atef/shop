import { create } from "zustand";

/**
 * The app's session, and nothing more.
 *
 * This is a shell, not authentication. There is no password, no token, no verification and no
 * server: it records which seeded person an app is acting as, so the screens can behave as
 * signed in or signed out. Nothing here is a security boundary, and the sign-in screen says so
 * in as many words. Real sign-in replaces this file rather than growing inside it.
 *
 * Each app has its own session, even when the apps share an origin during development. A
 * customer session in the storefront does not sign in to either staff app, and signing out of
 * one app leaves the others alone. Production origins provide the same separation naturally.
 */
export const sessionRoles = ["customer", "admin", "supplier"] as const;
export type SessionRole = (typeof sessionRoles)[number];

export type Person = {
  id: string;
  name: string;
  /** The same name in Arabic, so an Arabic screen never prints a Latin name. */
  ar: string;
  /** The number that identifies a customer across orders. Staff have none. */
  phone?: string;
};

/** The people a debug sign-in lands on: one per role, drawn from the demo marketplace. */
export const seededPeople: Record<SessionRole, Person> = {
  /**
   * The first clinic of the demo marketplace. Its number is the one every one of its orders
   * carries, which is what gives the person who signs in a history to look at instead of a
   * single order, and what the ownership rule compares against.
   */
  customer: {
    id: "customer-demo",
    name: "Nile Smile Dental Clinic",
    ar: "عيادة نايل سمايل للأسنان",
    phone: "+201010000000",
  },
  admin: { id: "admin-demo", name: "Super admin", ar: "المشرف العام" },
  supplier: { id: "supplier-demo", name: "Nile Supply", ar: "نايل سبلاي" },
};

export type Session = Person & {
  role: SessionRole;
  /** When this session started, so a later real session can expire one of these. */
  signedInAt: string;
};

export const sessionStorageKeys: Record<SessionRole, string> = {
  customer: "kelancare.customer.session.v1",
  admin: "kelancare.admin.session.v1",
  supplier: "kelancare.supplier.session.v1",
};

/** The former shared slot is intentionally never read or migrated. */
export const legacySessionStorageKey = "kelancare.session.v1";

/** One store per app role. Creating a store reads only that app's record. */
type SessionStore = {
  session: Session | null;
  /** The debug sign-in for the app this store belongs to. */
  signIn: () => Session;
  /** Signing out only clears the app this store belongs to. */
  signOut: () => void;
};

function parse(raw: string | null, role: SessionRole): Session | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Session> | null;
    if (!value || typeof value !== "object") return null;
    if (typeof value.id !== "string" || !value.id) return null;
    if (typeof value.name !== "string" || !value.name) return null;
    // A record under one app's key must never sign in a different app.
    if (value.role !== role) return null;
    return {
      id: value.id,
      name: value.name,
      ar: typeof value.ar === "string" && value.ar ? value.ar : value.name,
      phone: typeof value.phone === "string" && value.phone ? value.phone : undefined,
      role,
      signedInAt:
        typeof value.signedInAt === "string" ? value.signedInAt : "",
    };
  } catch {
    return null;
  }
}

function stored(role: SessionRole): Session | null {
  try {
    return parse(localStorage.getItem(sessionStorageKeys[role]), role);
  } catch {
    // Private mode, or no storage at all: the session lives in memory for this tab.
    return null;
  }
}

function keep(role: SessionRole, session: Session | null) {
  try {
    const key = sessionStorageKeys[role];
    if (session) localStorage.setItem(key, JSON.stringify(session));
    else localStorage.removeItem(key);
  } catch {
    /* Memory only */
  }
}

function createSessionStore(role: SessionRole) {
  return create<SessionStore>()((set) => ({
    session: stored(role),
    signIn() {
      const session: Session = {
        ...seededPeople[role],
        role,
        signedInAt: new Date().toISOString(),
      };
      keep(role, session);
      set({ session });
      return session;
    },
    signOut() {
      keep(role, null);
      set({ session: null });
    },
  }));
}

type SessionStoreHook = ReturnType<typeof createSessionStore>;
const stores: Partial<Record<SessionRole, SessionStoreHook>> = {};

/** Lazily gets the store for one app, so its first read touches only its own storage key. */
export function sessionStoreFor(role: SessionRole): SessionStoreHook {
  return (stores[role] ??= createSessionStore(role));
}

/** The session as one app sees it. */
export function useSession(role: SessionRole): Session | null {
  return sessionStoreFor(role)((state) => state.session);
}

/** The same answer for a caller outside React, such as a command handler. */
export function sessionFor(role: SessionRole): Session | null {
  return sessionStoreFor(role).getState().session;
}

/**
 * Who is asking to act on a customer order. The storefront can only supply its own customer;
 * staff authority is exercised from the staff app's own session and never borrowed here.
 */
export function useOrderActor(): { phone?: string } | undefined {
  const customer = useSession("customer");
  return customer ? { phone: customer.phone } : undefined;
}
