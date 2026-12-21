import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { routeNames } from "@shop/core/router/route_names";
import { useSession } from "../../state/session";

/**
 * A screen that only the signed-in person may open. A guest is sent to the one sign-in screen
 * with the path they asked for, and the screen's own `next` brings them back to it, so the
 * redirect costs them the screen rather than the place they were going.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const session = useSession("customer");
  const location = useLocation();
  if (session) return <>{children}</>;
  const next = encodeURIComponent(location.pathname + location.search);
  return (
    <Navigate to={routeNames.customer.signIn + "?next=" + next} replace />
  );
}
