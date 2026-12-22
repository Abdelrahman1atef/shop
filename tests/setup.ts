import { beforeEach } from "vitest";
import { configure } from "@testing-library/react";
import { forgetReads } from "@shop/core/query/read";
import { sessionRoles, sessionStoreFor, legacySessionStorageKey } from "@shop/shared/state/session";

/**
 * A screen is a chunk now: opening a route in a test downloads it, parses it and
 * then renders it, which is slower than the synchronous render the older tests were
 * written against, and slower again with two workers rendering at once. This is the
 * window `findBy` and `waitFor` poll for the element a test asserts on; it skips
 * nothing, and an element that never arrives still fails the test.
 */
configure({ asyncUtilTimeout: 5000 });

/**
 * The suite pins the interface language to English before any test file is imported.
 *
 * Arabic is the product's default language, so the i18next instance would start in Arabic and
 * every test written against English copy would fail. A test that is about Arabic asks for it
 * with `?lang=ar`, which the i18n entry reads before this default.
 */
if (typeof localStorage !== "undefined") {
  localStorage.setItem("dentora.language", "en");
}

/**
 * The read-through cache is shared by every screen in a browser tab, which is what makes it
 * useful; in a test file it would carry one case's answer into the next. Each case starts with
 * an empty cache, the way it starts with an empty store.
 */
beforeEach(() => {
  forgetReads();
});

/**
 * Every case starts signed out, like a fresh browser: a session is part of the state under test,
 * so a test that needs one asks for it (`tests/session.ts`) and one that does not stays a guest.
 */
beforeEach(() => {
  for (const role of sessionRoles) sessionStoreFor(role).getState().signOut();
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem(legacySessionStorageKey);
  }
});

/**
 * The sign-in path's one seam.
 *
 * The store talks to the API through an ApiConsumer; here that consumer is replaced with an
 * in-memory one, so a test can fill the real form and sign in without a server. Every case
 * starts signed out, and any password that is not empty is accepted, which is the only rule the
 * form and the server now share.
 */
beforeEach(async () => {
  const { ok, err } = await import("@shop/core/result/result");
  const { failure } = await import("@shop/core/result/failure");
  const { setSessionTransport } = await import("@shop/shared/state/session");
  const clinic = {
    userId: "customer-demo",
    role: "customer" as const,
    app: "customer" as const,
    name: "Nile Smile Dental Clinic",
    nameAr: "عيادة نايل سمايل للأسنان",
    email: "clinic@example.com",
    phone: "+201010000000",
    permissions: [],
    signedInAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  };
  setSessionTransport({
    get: async () => err(failure("unavailable", "Sign in to continue.")),
    post: (async (path: string, body: unknown, schema: { parse: (value: unknown) => unknown }) => {
      if (path.endsWith("/auth/logout")) return ok(schema.parse({ signedOut: true }));
      const input = (body ?? {}) as { password?: string; name?: string; app?: string };
      if (typeof input.password === "string" && input.password.length < 1) {
        return err(failure("validation", "Email or password is not correct."));
      }
      if (input.app === "supplier") {
        // The supplier app signs in as the supplier the invitation scoped them to.
        const supplier = {
          ...clinic,
          role: "supplier" as const,
          app: "supplier" as const,
          name: "Kelancare Supply",
          email: "supplier@kelancare.example",
          supplierId: "kelancare-supply",
        };
        return ok(schema.parse(supplier));
      }
      const view = input.name ? { ...clinic, name: input.name } : clinic;
      return ok(schema.parse(view));
    }) as never,
    put: async () => err(failure("unavailable", "Not supported.")),
    patch: async () => err(failure("unavailable", "Not supported.")),
    delete: async () => err(failure("unavailable", "Not supported.")),
  });
});
