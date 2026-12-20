import { useId, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { groupDateDigits, parseDate } from "@shop/core/utils/dates";
import "../styles/date-field.css";

/**
 * A date the marketplace shows and takes in one shape: day/month/year.
 *
 * The visible field is ours, so it prints 20/12/2026 (٢٠/١٢/٢٠٢٦ in Arabic) no matter what
 * language the browser itself is set to. Typing works the same way: the digits are grouped into
 * day, month and year as they are typed, so a phone keypad without a slash key still gets there,
 * and both digit sets are read.
 *
 * The picker behind the calendar button is the browser's own, because a native date picker is the
 * best input on a phone. That picker never shows its own text: the field you read is ours.
 */
export function DateField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  /** The ISO day the store keeps, or an empty string for no date. */
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}) {
  const { t, date } = useLocale();
  const id = useId();
  const native = useRef<HTMLInputElement>(null);
  // While a person types, the field holds what they typed. Once they leave it, the value is
  // written back in the marketplace's shape.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value ? date(value) : "");

  const commit = () => {
    if (draft === null) return;
    const day = parseDate(draft);
    setDraft(null);
    if (day && day !== value) onChange(day);
  };

  // A complete day is applied as soon as it is typed, so the field never waits for a click
  // somewhere else before the report follows it.
  const type = (text: string) => {
    // A day pasted in the store's own shape is taken as it is rather than regrouped.
    const pasted = /^\s*\d{4}-\d{1,2}-\d{1,2}\s*$/.test(text) ? parseDate(text) : null;
    const grouped = pasted ? "" : groupDateDigits(text);
    const day = pasted ?? (grouped.length === 10 ? parseDate(grouped) : null);
    if (day) {
      setDraft(null);
      if (day !== value) onChange(day);
      return;
    }
    setDraft(grouped);
  };

  const openPicker = () => {
    const input = native.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      // A browser without the picker API still opens the field's own picker on a click.
      input.focus();
      input.click();
    }
  };

  return (
    <div className="date-field">
      <label htmlFor={id}>{label}</label>
      <div className="date-field-control">
        <input
          id={id}
          className="date-field-text"
          type="text"
          dir="ltr"
          autoComplete="off"
          inputMode="numeric"
          placeholder={t("dd/mm/yyyy")}
          value={shown}
          onChange={(event) => type(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            } else if (event.key === "Escape") {
              setDraft(null);
            }
          }}
        />
        <button
          type="button"
          className="date-field-picker"
          aria-label={t("Choose a date")}
          onClick={openPicker}
        >
          <CalendarDays size={17} />
        </button>
        <input
          ref={native}
          className="date-field-native"
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          min={min}
          max={max}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}
