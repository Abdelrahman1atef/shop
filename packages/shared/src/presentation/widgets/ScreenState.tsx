import type { ReactNode } from "react";
import { useLocale } from "@shop/core/i18n";
import { StatePanel } from "@shop/core/ui";
import { failureMessageKey, type Failure } from "@shop/core/result/failure";

/**
 * The union every feature screen already builds in its `*_states.ts`.
 *
 * The feature unions stay at these three statuses. A screen is empty when its
 * data is empty, which is a fact about the data, not a fourth state: modelling
 * it as a status lets a screen claim "nothing here" before it has looked. If a
 * feature union ever grows a status, this type grows with it, and the
 * assignability check in tests/ui-states.test.tsx fails until it does.
 */
export type ScreenStatus =
  | { status: "loading" }
  | {
      status: "success";
      /** A refresh is running behind this answer, so the screen is faded rather than emptied. */
      refreshing?: boolean;
      /** The refresh failed. What is on screen is the older answer, and the note says so. */
      refreshFailure?: Failure;
    }
  | { status: "error"; failure: Failure };

/** The copy an empty screen needs. Passing it is what makes the screen empty. */
export type ScreenEmpty = {
  title: string;
  detail?: string;
  action?: { label: string; onClick: () => void; primary?: boolean };
  secondary?: { label: string; onClick: () => void };
};

/**
 * Renders one screen's loading, error and empty case from its state union.
 *
 * The empty case is only reachable from success, which is the whole point: a
 * screen cannot show "nothing here" before it knows there is nothing there.
 * The failure copy comes from the failure's code, so an English message from
 * the layer below never reaches the Arabic UI.
 */
export function ScreenState({
  screen,
  loading,
  empty,
  errorTitle,
  onRetry,
  retryLabel,
  children,
}: {
  screen: ScreenStatus;
  /** Usually a skeleton that holds the screen's layout. */
  loading: ReactNode;
  empty?: ScreenEmpty;
  errorTitle: string;
  onRetry?: () => void;
  retryLabel?: string;
  children: ReactNode;
}) {
  const { t } = useLocale();
  if (screen.status === "loading") return <>{loading}</>;
  if (screen.status === "error")
    return (
      <StatePanel
        tone="error"
        title={errorTitle}
        detail={t(failureMessageKey(screen.failure))}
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
        title={empty.title}
        detail={empty.detail}
        action={empty.action}
        secondaryAction={empty.secondary}
      />
    );
  // A loaded screen renders exactly as it did: no wrapper, no class, nothing to lay out
  // differently. The faded wrapper exists only while a refresh runs or after one failed, which
  // are states the screen could not reach before.
  if (!screen.refreshing && !screen.refreshFailure) return <>{children}</>;
  return (
    <>
      {screen.refreshFailure && (
        <p className="refresh-note" role="status">
          {t("Showing what was loaded earlier.")}{" "}
          {t(failureMessageKey(screen.refreshFailure))}
          {onRetry && retryLabel && (
            <button type="button" className="text-link" onClick={onRetry}>
              {retryLabel}
            </button>
          )}
        </p>
      )}
      <div
        className={screen.refreshing ? "refreshing" : undefined}
        aria-busy={screen.refreshing || undefined}
      >
        {children}
      </div>
    </>
  );
}
