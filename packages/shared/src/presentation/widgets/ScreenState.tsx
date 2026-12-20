import type { ReactNode } from "react";
import { StatePanel } from "@shop/core/ui";
import type { Failure } from "@shop/core/result/failure";

/** The union every feature screen already builds in its `*_states.ts`. */
export type ScreenStatus =
  | { status: "loading" }
  | { status: "success" }
  | { status: "error"; failure: Failure };

/**
 * Renders one screen's loading, error and empty case from its state union.
 *
 * The empty case is only reachable from success, which is the whole point: a
 * screen cannot show "nothing here" before it knows there is nothing there.
 * Every view that has a state union goes through this instead of deciding on
 * `status === "success"` itself.
 */
export function ScreenState({
  screen,
  loading,
  empty = false,
  emptyTitle,
  emptyDetail,
  emptyAction,
  errorTitle,
  onRetry,
  retryLabel,
  children,
}: {
  screen: ScreenStatus;
  /** Usually a skeleton that holds the screen's layout. */
  loading: ReactNode;
  empty?: boolean;
  emptyTitle?: string;
  emptyDetail?: string;
  emptyAction?: { label: string; onClick: () => void };
  errorTitle: string;
  onRetry?: () => void;
  retryLabel?: string;
  children: ReactNode;
}) {
  if (screen.status === "loading") return <>{loading}</>;
  if (screen.status === "error")
    return (
      <StatePanel
        tone="error"
        title={errorTitle}
        detail={screen.failure.message}
        action={
          onRetry && retryLabel
            ? { label: retryLabel, onClick: onRetry }
            : undefined
        }
      />
    );
  if (empty)
    return (
      <StatePanel
        tone="empty"
        title={emptyTitle ?? ""}
        detail={emptyDetail}
        action={emptyAction}
      />
    );
  return <>{children}</>;
}
