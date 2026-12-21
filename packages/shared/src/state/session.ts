import { create } from "zustand";

/**
 * The app's session, and nothing more.
 *
 * This is a shell, not authentication. There is no password, no token, no verification and no
 * server: it records which seeded person an app is acting as, so the screens can behave as
 * signed in or signed out. Nothing here is a security boundary, and the sign-in screen says so
 * in as many words. Real sign-in replaces this file rather than growing inside it.
 *
 * One person is signed in at a time. Each app reads the session only for its own role, so a
 * customer signed in on the storefront is a guest in the admin app, which is the same thing
 * that happens when the three apps run on three origins and share no storage.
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

export const sessionStorageKey = "kelancare.session.v1";

const known = new Set<string>(sessionRoles);

/** A stored session, or nothing: a damaged or foreign record is a signed-out app, not a crash. */
function parse(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Session> | null;
    if (!value || typeof value !== "object") return null;
    if (typeof value.id !== "string" || !value.id) return null;
    if (typeof value.name !== "string" || !value.name) return null;
    if (typeof value.role !== "string" || !known.has(value.role)) return null;
    return {
      id: value.id,
      name: value.name,
      ar: typeof value.ar === "string" && value.ar ? value.ar : value.name,
      phone: typeof value.phone === "string" && value.phone ? value.phone : undefined,
      role: value.role as SessionRole,
      signedInAt:
        typeof value.signedInAt === "string" ? value.signedInAt : "",
    };
  } catch {
    return null;
  }
}

function stored(): Session | null {
  try {
    return parse(localStorage.getItem(sessionStorageKey));
  } catch {
    // Private mode, or no storage at all: the session lives in memory for this tab.
    return null;
  }
}

function keep(session: Session | null) {
  try {
    if (session) localStorage.setItem(sessionStorageKey, JSON.stringify(session));
    else localStorage.removeItem(sessionStorageKey);
  } catch {
    /* Memory only */
  }
}

type SessionStore = {
  session: Session | null;
  /** The debug sign-in: the seeded person for that role, with no credentials at all. */
  signIn: (role: SessionRole) => Session;
  signOut: () => void;
};

export const useSessionStore = create<SessionStore>()((set) => ({
  session: stored(),
  signIn(role) {
    const session: Session = {
      ...seededPeople[role],
      role,
      signedInAt: new Date().toISOString(),
    };
    keep(session);
    set({ session });
    return session;
  },
  signOut() {
    keep(null);
    set({ session: null });
  },
}));

/**
 * The session as one app sees it. A person signed in for another role is signed out here, so
 * each app's gate is a single check rather than a role test at every call site.
 */
export function useSession(role: SessionRole): Session | null {
  return useSessionStore((state) =>
    state.session?.role === role ? state.session : null,
  );
}

/** The same answer for a caller outside React, such as a command handler. */
export function sessionFor(role: SessionRole): Session | null {
  const session = useSessionStore.getState().session;
  return session?.role === role ? session : null;
}

/**
 * Who is asking to act on an order, in the shape the commands take. An admin is exempt and a
 * customer is their own number; a guest has no actor at all, so the command refuses.
 */
export function useOrderActor(): { phone?: string; admin?: boolean } | undefined {
  const admin = useSession("admin");
  const customer = useSession("customer");
  if (admin) return { admin: true };
  return customer ? { phone: customer.phone } : undefined;
}
