import type { HTMLAttributes, ReactNode } from "react";

/**
 * The one toolbar. Sort, search and filters sit in it side by side and the row
 * uses the whole content width: the fields share the space between them instead
 * of each holding a fixed width at one end of an empty row. As the screen
 * narrows they wrap by halves and then one by one, so nothing is ever squeezed.
 */
export function Toolbar({
  label,
  flush = false,
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  /** The accessible name of the group, e.g. "Sort and filter products". */
  label: string;
  /** Drops the surface, for a toolbar that already sits inside a card. */
  flush?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={
        "toolbar" + (flush ? " toolbar--flush" : "") +
        (className ? " " + className : "")
      }
      role="group"
      aria-label={label}
      {...rest}
    >
      {children}
    </div>
  );
}

/** One labelled control in the toolbar. */
export function ToolbarField({
  label,
  hint,
  tight = false,
  wide = false,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  /** Keeps the field at its natural width, for a short control. */
  tight?: boolean;
  /** Gives the field twice the share, for a search box. */
  wide?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={[
        "toolbar__field",
        tight ? "toolbar__field--tight" : "",
        wide ? "toolbar__field--wide" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="field__label">{label}</span>
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </div>
  );
}

/** The end of the toolbar: counts, a clear action, a primary button. */
export function ToolbarActions({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={"toolbar__actions" + (className ? " " + className : "")}>
      {children}
    </div>
  );
}
