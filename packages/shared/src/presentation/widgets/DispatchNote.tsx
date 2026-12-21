import { Clock } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import {
  beforeCutoff,
  DISPATCH_CUTOFF_HOUR,
  dispatchOn,
  minutesToCutoff,
} from "../../domain/dispatch";
import type { Supplier } from "../../domain/suppliers";
import { useNow } from "../use_now";

/**
 * The countdown to the store's daily dispatch cut-off, and the day the order would actually leave
 * the seller if it were placed now. Both numbers come from `domain/dispatch.ts`, which is also
 * what the catalogue's "arrives tomorrow" filter reads, so the page cannot promise a dispatch the
 * filter would not honour.
 *
 * A countdown is only useful while it is running, so it stops offering one once the cut-off has
 * passed and states the day instead. That is the same moment the facet goes quiet.
 */
export function DispatchNote({
  supplier,
  className = "",
}: {
  supplier?: Supplier;
  className?: string;
}) {
  const { t, number, date } = useLocale();
  const now = useNow();
  const leaves = dispatchOn(now, supplier);
  if (!supplier || !leaves) return null;
  const left = minutesToCutoff(now);
  const hours = Math.floor(left / 60);
  const minutes = left % 60;
  const clock =
    hours > 0
      ? t("{{hours}} hr {{minutes}} min", {
          hours: number(hours),
          minutes: number(minutes),
        })
      : t("{{minutes}} min", { minutes: number(minutes) });
  const day = date(leaves.slice(0, 10));
  return (
    <p className={"dispatch-note inline" + (className ? " " + className : "")}>
      <Clock size={17} aria-hidden />
      {beforeCutoff(now) ? (
        <span>{t("Order within {{time}} and it leaves on {{date}}", { time: clock, date: day })}</span>
      ) : (
        <span>
          {t("Today's dispatch has closed; the next order leaves on {{date}}", {
            date: day,
          })}
        </span>
      )}
    </p>
  );
}

/**
 * The same countdown for every seller in a cart, because each one dispatches on its own day.
 */
export function DispatchPanel({
  suppliers,
  now = new Date().toISOString(),
}: {
  suppliers: { supplier?: Supplier; name: string }[];
  /** The moment to read the cut-off at; the checkout passes its own clock in tests. */
  now?: string;
}) {
  const { t, number, date } = useLocale();
  if (!suppliers.length) return null;
  const left = minutesToCutoff(now);
  const hours = Math.floor(left / 60);
  const minutes = left % 60;
  const clock =
    hours > 0
      ? t("{{hours}} hr {{minutes}} min", {
          hours: number(hours),
          minutes: number(minutes),
        })
      : t("{{minutes}} min", { minutes: number(minutes) });
  return (
    <div className="dispatch-panel stack">
      <strong className="inline">
        <Clock size={18} aria-hidden />
        {beforeCutoff(now)
          ? t("Order within {{time}} to leave today", { time: clock })
          : t("Today's dispatch has closed", { time: clock })}
      </strong>
      {suppliers.map((row) => {
        const leaves = dispatchOn(now, row.supplier);
        return (
          <small key={row.name} className="between">
            <span>{row.name}</span>
            <span>
              {leaves
                ? t("Leaves on {{date}}", { date: date(leaves.slice(0, 10)) })
                : t("No dispatch day")}
            </span>
          </small>
        );
      })}
      <small className="muted">
        {t("The courier is collected at {{hour}}:{{minute}} every day", {
          hour: number(DISPATCH_CUTOFF_HOUR),
          minute: number(0),
        })}
      </small>
    </div>
  );
}
