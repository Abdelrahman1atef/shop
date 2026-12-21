import { Admin } from "../apps/admin-web/src/App";
import { Supplier } from "../apps/supplier-web/src/App";
import { sessionStoreFor, type SessionRole } from "@shop/shared/state/session";

/**
 * The session a test needs, the way a person gets one: the debug sign-in, no credentials.
 *
 * `tests/setup.ts` signs out before every case, so a test that needs an app past its gate asks
 * for it here. A test about the gate itself leaves this out, which is what makes it a guest.
 */
export function signInAs(role: SessionRole) {
  sessionStoreFor(role).getState().signIn();
}

/**
 * The app a file is about to render decides which role it needs. The existing suites are about
 * the store, the workspace and the purchase, not about signing in, so their mount helpers ask
 * for the role of the app they are mounting instead of every case repeating it.
 */
/** The component an element renders, or the component itself when one is passed straight in. */
function componentOf(app: unknown): unknown {
  return (app as { type?: unknown } | null | undefined)?.type ?? app;
}

export function signInFor(app: unknown) {
  const component = componentOf(app);
  signInAs(
    component === Admin ? "admin" : component === Supplier ? "supplier" : "customer",
  );
}
