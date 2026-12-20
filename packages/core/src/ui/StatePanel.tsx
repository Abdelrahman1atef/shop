import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader } from "lucide-react";
import "../theme/state.css";

export type StateTone = "loading" | "empty" | "error";

const icons = { loading: Loader, empty: Inbox, error: AlertTriangle };

/**
 * One block for the loading, empty and error case of any screen, in every app.
 *
 * Copy is passed in already translated, so the primitive carries no strings of
 * its own: a screen cannot ship an untranslated state by accident. Loading and
 * empty announce politely, an error interrupts, and a loading block is marked
 * busy so assistive tech does not read the screen as finished.
 */
export function StatePanel({
  tone,
  title,
  detail,
  action,
  compact = false,
  children,
}: {
  tone: StateTone;
  title: string;
  detail?: string;
  action?: { label: string; onClick: () => void };
  compact?: boolean;
  children?: ReactNode;
}) {
  const Icon = icons[tone];
  return (
    <div
      className={"state-panel " + tone + (compact ? " compact" : "")}
      role={tone === "error" ? "alert" : "status"}
      aria-busy={tone === "loading" ? true : undefined}
    >
      <span className="state-icon" aria-hidden="true">
        <Icon size={compact ? 19 : 25} />
      </span>
      <strong>{title}</strong>
      {detail && <p>{detail}</p>}
      {children}
      {action && (
        <button className="secondary" type="button" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
