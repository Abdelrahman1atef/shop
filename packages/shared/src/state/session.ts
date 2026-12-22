import { create } from "zustand";
import { createApiConsumer } from "@shop/core/http/client";
import { sessionViewSchema, type SessionView } from "@shop/contract/identity";
import { z } from "zod";

const signedOutSchema = z.object({ signedOut: z.boolean() });

/**
 * The app's session.
 *
 * The customer session is real: it comes from the API (`/auth/me`, `/auth/login`,
 * `/auth/register`) as an httpOnly cookie, and this file only mirrors it in memory and in
 * storage so the screens can render without waiting. The staff apps still use the seeded debug
 * session until supplier sign-in (F1.2) and admin sign-in with its second factor (F1.3) land;
 * that path is marked as such and is not a security boundary.
 *
 * Each app has its own session: the API issues one cookie per app, and the storage keys are
 * separate, so a customer session never opens the admin app and signing out of one leaves the
 * others alone.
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
  /** The supplier a supplier session belongs to; every supplier screen reads through it. */
  supplierId?: string;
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
  /** True once the API has answered who, if anyone, is signed in. */
  restored: boolean;
  /** Asks the API who is signed in and mirrors the answer. */
  restore: () => Promise<void>;
  /**
   * Signs a customer in with their own credentials. Throws with the API's message.
   *
   * `rememberMe` is the box on the form: the server decides what a long session means for this
   * app, and the app only says whether the person asked for one.
   */
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<Session>;
  /** Creates a customer account and signs them in. */
  signUp: (input: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<Session>;
  /** Signs out of this app only. */
  signOut: () => void;
  /** The staff debug sign-in, until supplier and admin identity land. Not authentication. */
  signInDebug: () => Session;
  /** Applies an authoritative answer, from the API or from a test. */
  adopt: (session: Session | null) => void;
};

/**
 * The one seam for the sign-in path.
 *
 * Production builds an ApiConsumer over axios; a test installs a fake with the same interface,
 * so the screen, the store and the errors are exercised for real and only the network is
 * replaced. One seam, not a wait in every test.
 */
let api = createApiConsumer();

export function setSessionTransport(next: typeof api | null): void {
  api = next ?? createApiConsumer();
}

function fromView(view: SessionView, role: SessionRole): Session {
  return {
    id: view.userId,
    name: view.name,
    ar: view.nameAr ?? view.name,
    phone: view.phone,
    role,
    signedInAt: view.signedInAt,
    supplierId: view.supplierId,
  };
}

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
  const adopt = (session: Session | null, set: (value: { session: Session | null }) => void) => {
    keep(role, session);
    set({ session });
  };
  return create<SessionStore>()((set) => ({
    session: stored(role),
    restored: false,
    adopt(session) {
      adopt(session, set);
    },
    async restore() {
      if (role === "admin") {
        // The admin app still opens on the debug card; its real sign-in lands with F1.3.
        set({ restored: true });
        return;
      }
      const result = await api.get("/auth/me", sessionViewSchema);
      // A failure here is "we could not ask", not "nobody is signed in": signing somebody out
      // because the network dropped would lose their cart flow mid-checkout. Only an answer
      // replaces the session; a revoked cookie is caught by the next authenticated call.
      if (result.isOk()) adopt(fromView(result.value, role), set);
      set({ restored: true });
    },
    async signIn(email, password, rememberMe = false) {
      const result = await api.post(
        "/auth/login",
        { email, password, app: role, rememberMe },
        sessionViewSchema,
      );
      if (result.isErr()) throw new Error(result.error.message);
      const session = fromView(result.value, role);
      adopt(session, set);
      return session;
    },
    async signUp(input) {
      const result = await api.post("/auth/register", input, sessionViewSchema);
      if (result.isErr()) throw new Error(result.error.message);
      const session = fromView(result.value, role);
      adopt(session, set);
      return session;
    },
    signOut() {
      adopt(null, set);
      // The screen clears at once; the server call is a courtesy that cannot fail the sign-out.
      if (role !== "admin") void api.post("/auth/logout", {}, signedOutSchema);
    },
    signInDebug() {
      const session: Session = {
        ...seededPeople[role],
        role,
        signedInAt: new Date().toISOString(),
      };
      adopt(session, set);
      return session;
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
