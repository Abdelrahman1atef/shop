import { useId, type ReactNode } from "react";

/**
 * A labelled field: the label, the control, and the one place an error or a
 * hint about it appears. The label wraps the control, so pressing it focuses
 * the control and a screen reader reads them as one.
 */
export function Field({
  label,
  hint,
  error,
  inline = false,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  /** Label and control on one line, for a checkbox or a short switch. */
  inline?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <label
      className={
        "field" + (inline ? " field--inline" : "") +
        (className ? " " + className : "")
      }
      htmlFor={id}
    >
      {!inline && <span className="field__label">{label}</span>}
      {children}
      {error ? (
        <span className="field__error" role="alert">
          {error}
        </span>
      ) : (
        hint && <span className="field__hint">{hint}</span>
      )}
    </label>
  );
}
