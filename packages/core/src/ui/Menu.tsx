import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export type MenuItem = {
  label: string;
  onSelect: () => void;
  icon?: ReactNode;
  /** Reads and behaves as destructive. */
  danger?: boolean;
  separatorBefore?: boolean;
};

/**
 * A row-action menu. One trigger, one panel, the same row height and the same
 * shadow as the select menu, so a dropdown looks like a dropdown wherever it
 * opens. Arrow keys move, Enter chooses, Escape closes and returns focus to the
 * trigger, and a click outside closes it.
 */
export function Menu({
  label,
  trigger,
  items,
  align = "end",
}: {
  /** The accessible name of the trigger, e.g. "Actions for Kesla gloves". */
  label: string;
  trigger: ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setActive(0);
    panel.current?.focus();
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

  const close = (restore = true) => {
    setOpen(false);
    if (restore) button.current?.focus();
  };

  return (
    <div className="menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="icon"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((state) => !state)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          ref={panel}
          role="menu"
          aria-label={label}
          tabIndex={-1}
          className="menu__panel"
          style={align === "start" ? { insetInlineEnd: "auto" } : undefined}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => (index + 1) % items.length);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => (index - 1 + items.length) % items.length);
            } else if (event.key === "Escape") {
              event.preventDefault();
              close();
            } else if (event.key === "Tab") {
              setOpen(false);
            }
          }}
        >
          {items.map((item, index) => (
            <div key={item.label}>
              {item.separatorBefore && <div className="menu__separator" />}
              <button
                type="button"
                role="menuitem"
                tabIndex={index === active ? 0 : -1}
                className={
                  "menu__item" + (item.danger ? " menu__item--danger" : "")
                }
                onMouseEnter={() => setActive(index)}
                onClick={() => {
                  close();
                  item.onSelect();
                }}
              >
                <span>{item.label}</span>
                {item.icon}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
