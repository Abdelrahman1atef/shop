import { useNavigate, useSearchParams } from "react-router";
import { routeNames } from "@shop/core/router/route_names";
import { SignInScreen } from "@shop/shared/presentation/widgets/SignInScreen";

/**
 * Where a sign-in may return to: a path inside this app, never another origin. A link with
 * `?next=` is how a screen that needs a session sends a person here and gets them back.
 */
function returnPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return routeNames.customer.home;
  }
  return raw;
}

/** The storefront's sign-in route: the one screen, with the way back it was given. */
export function SignInRouteView({ mode }: { mode?: "signup" } = {}) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = returnPath(params.get("next"));
  return (
    <SignInScreen
      role="customer"
      initialMode={mode}
      onSignedIn={() => navigate(next, { replace: true })}
    />
  );
}
