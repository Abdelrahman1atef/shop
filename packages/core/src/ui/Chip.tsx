import { X } from "lucide-react";
import type { ReactNode } from "react";

/**
 * An applied filter, shown as a chip beside the sort so the row says what is
 * narrowing the list without opening anything. The × removes that one filter;
 * the caller supplies its accessible name, because "Remove" alone tells a
 * screen reader nothing.
 */
export function Chip({
  label,
  value,
  onRemove,
  removeLabel,
  plain = false,
}: {
  label: string;
  value?: string;
  onRemove?: () => void;
  removeLabel?: string;
  /** A chip that only reports, with no ×. */
  plain?: boolean;
}) {
  return (
    <span className={"chip" + (plain ? " chip--plain" : "")}>
      <span>{label}</span>
      {value && <span className="chip__value">{value}</span>}
      {onRemove && (
        <button
          type="button"
          className="chip__x"
          aria-label={removeLabel ?? label}
          onClick={onRemove}
        >
          <X size={14} aria-hidden />
        </button>
      )}
    </span>
  );
}

/** A facet value that is on or off, in the row above the results. */
export function ChipToggle({
  pressed,
  onClick,
  label,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  /** An accessible name when the visible text alone would be ambiguous, such as a language. */
  label?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="chip-toggle"
      aria-pressed={pressed}
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
