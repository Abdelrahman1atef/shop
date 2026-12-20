import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check, ChevronDown } from "lucide-react";

export type SelectOption = { value: string; label: string };

/**
 * The one dropdown. A select-only combobox: the trigger shows the current value
 * (and, when asked, a small caption above it), and the open list is the app's
 * own menu rather than the browser's, so it carries the same radius, shadow,
 * row height and selected mark in all three apps and in both directions.
 *
 * Keyboard: Up/Down move, Home/End jump, Enter or Space choose, Escape closes
 * without choosing, Tab closes and moves on. Typing a letter jumps to the first
 * option that starts with it. Focus stays on the trigger and the active option
 * is announced through aria-activedescendant, which is the pattern a screen
 * reader expects from a select.
 */
export function Select({
  value,
  onChange,
  options,
  label,
  caption,
  icon,
  size = "md",
  disabled = false,
  className = "",
  id,
  menuLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** The accessible name of the control. */
  label: string;
  /** A small line above the value, e.g. "Sort by". */
  caption?: string;
  icon?: ReactNode;
  size?: "sm" | "md";
  disabled?: boolean;
  className?: string;
  id?: string;
  /** The accessible name of the open list; defaults to `label`. */
  menuLabel?: string;
}) {
  const generated = useId();
  const rootId = id ?? "select" + generated;
  const listId = rootId + "-list";
  const optionId = (index: number) => `${rootId}-option-${index}`;
  const [open, setOpen] = useState(false);
  const selected = options.findIndex((option) => option.value === value);
  const [active, setActive] = useState(Math.max(0, selected));
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLDivElement>(null);

  // Every open starts on the option the control is showing, so Up/Down walk
  // from where the person already is.
  useEffect(() => {
    if (open) setActive(Math.max(0, selected));
  }, [open, selected]);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, [open]);

  const current = options[selected] ?? options[0];
  const last = options.length - 1;

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
    trigger.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!open) setOpen(true);
        else setActive((index) => Math.min(last, index + 1));
        return;
      case "ArrowUp":
        event.preventDefault();
        if (!open) setOpen(true);
        else setActive((index) => Math.max(0, index - 1));
        return;
      case "Home":
        if (!open) return;
        event.preventDefault();
        setActive(0);
        return;
      case "End":
        if (!open) return;
        event.preventDefault();
        setActive(last);
        return;
      case "Enter":
      case " ":
        event.preventDefault();
        if (open) choose(active);
        else setOpen(true);
        return;
      case "Escape":
        if (!open) return;
        event.preventDefault();
        setOpen(false);
        // Closing never drops the person somewhere else on the page.
        trigger.current?.focus();
        return;
      case "Tab":
        setOpen(false);
        return;
      default:
        break;
    }
    // Type-ahead: one printable character jumps to the next matching option.
    if (event.key.length === 1 && /\S/.test(event.key)) {
      const needle = event.key.toLocaleLowerCase();
      const from = open ? active + 1 : 0;
      const ordered = [...options.slice(from), ...options.slice(0, from)];
      const hit = ordered.findIndex((option) =>
        option.label.toLocaleLowerCase().startsWith(needle),
      );
      if (hit >= 0) {
        event.preventDefault();
        if (!open) setOpen(true);
        setActive((from + hit) % options.length);
      }
    }
  };

  return (
    <div className={"select " + className} ref={root}>
      <div
        id={rootId}
        ref={trigger}
        role="combobox"
        tabIndex={disabled ? -1 : 0}
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        aria-label={label}
        aria-disabled={disabled || undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        className={
          "select__trigger" + (size === "sm" ? " select__trigger--sm" : "")
        }
        onClick={() => {
          if (!disabled) setOpen((state) => !state);
        }}
        onKeyDown={onKeyDown}
      >
        {icon && <span className="select__icon">{icon}</span>}
        <span className="select__label">
          {caption && <span className="select__caption">{caption}</span>}
          <span className="select__value">{current?.label ?? ""}</span>
        </span>
        <ChevronDown size={16} aria-hidden className="select__chevron" />
      </div>
      {open && (
        <ul
          role="listbox"
          id={listId}
          aria-label={menuLabel ?? label}
          className="select__menu"
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={optionId(index)}
              role="option"
              aria-selected={option.value === value}
              data-active={index === active}
              className="select__option"
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(index)}
            >
              <span>{option.label}</span>
              {option.value === value && <Check size={16} aria-hidden />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
