import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useLocale } from "../i18n";

/**
 * One collapsible group of the filter panel: a heading that opens and closes
 * it, and the options inside. A panel of these carries a long list of facets
 * without becoming a wall of controls, because only the groups a person opens
 * take up room.
 */
export function Facet({
  title,
  count,
  defaultOpen = true,
  children,
}: {
  title: string;
  /** How many options the group holds, shown beside its name. */
  count?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const { number } = useLocale();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="facet">
      <button
        type="button"
        className="facet__head"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((state) => !state)}
      >
        <span>
          {title}
          {count !== undefined && <small> ({number(count)})</small>}
        </span>
        <ChevronDown size={16} aria-hidden />
      </button>
      {open && (
        <div id={id} className="facet__body">
          {children}
        </div>
      )}
    </section>
  );
}
