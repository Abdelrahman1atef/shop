import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader } from "lucide-react";
import { Announcement } from "./Announcement";
import "../theme/state.css";

export type StateTone = "loading" | "empty" | "error";

const icons = { loading: Loader, empty: Inbox, error: AlertTriangle };

/**
 * One block for the loading, empty and error case of any screen, in every app.
 *
 * Copy is passed in already translated, so the primitive carries no strings of
 * its own: a screen cannot ship an untranslated state by accident.
 *
 * An error is announced on insertion, which is what role="alert" does. Loading
 * and empty cannot be announced that way: a live region that is created with
 * its text already inside it is not read out. So the visible block stays quiet
 * and a separate region mounts empty, then receives the text one tick later,
 * which is the change assistive tech announces.
 */
export function StatePanel({
  tone,
  title,
  detail,
  action,
  secondaryAction,
  compact = false,
  children,
}: {
  tone: StateTone;
  title: string;
  detail?: string;
  action?: { label: string; onClick: () => void; primary?: boolean };
  secondaryAction?: { label: string; onClick: () => void };
  compact?: boolean;
  children?: ReactNode;
}) {
  const Icon = icons[tone];
  return (
    <>
      {tone !== "error" && (
        <Announcement text={detail ? `${title} ${detail}` : title} />
      )}
      <div
        className={"state-panel " + tone + (compact ? " compact" : "")}
        role={tone === "error" ? "alert" : undefined}
      >
        <span className="state-icon" aria-hidden="true">
          <Icon size={compact ? 19 : 25} />
        </span>
        <strong>{title}</strong>
        {detail && <p>{detail}</p>}
        {children}
        {(action || secondaryAction) && (
          <div className="state-actions">
            {action && (
              <button
                className={action.primary ? "primary" : "secondary"}
                type="button"
                onClick={action.onClick}
              >
                {action.label}
              </button>
            )}
            {secondaryAction && (
              <button
                className="text-link"
                type="button"
                onClick={secondaryAction.onClick}
              >
                {secondaryAction.label}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
