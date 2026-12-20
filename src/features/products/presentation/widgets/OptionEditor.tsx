import { Plus, X, Check } from "lucide-react";
import { templates } from "../../../../shared/domain/options";
import type { OptionGroup, Category } from "../../../../shared/domain/shop";
import { useLocale } from "../../../../core/i18n/index";

export type Draft = {
  name: string;
  values: string;
  initial: string;
  custom: boolean;
};
export function draft(group: OptionGroup, category: Category): Draft {
  return {
    ...group,
    values: group.values.join(", "),
    custom: !templates[category].some((g) => g.name === group.name),
  };
}
export function parseDraft(row: Draft): OptionGroup {
  const values = row.values
    .split(/[,،]/)
    .map((value) => value.trim())
    .filter(Boolean);
  return {
    name: row.name.trim(),
    values,
    initial: values.includes(row.initial) ? row.initial : (values[0] ?? ""),
  };
}

type Props = {
  category: Category;
  categoryName: string;
  rows: Draft[];
  onChange: (rows: Draft[]) => void;
  invalid: boolean;
};
export function OptionEditor({
  category,
  categoryName,
  rows,
  onChange,
  invalid,
}: Props) {
  const { t } = useLocale();
  const remove = (index: number) =>
    onChange(rows.filter((_, i) => i !== index));
  const change = (index: number, update: Partial<Draft>) =>
    onChange(rows.map((row, i) => (index === i ? { ...row, ...update } : row)));
  return (
    <fieldset className="option-editor">
      <legend>
        {t("Product options")} <span className="demo">{categoryName}</span>
      </legend>
      <small>
        {t("Choose what shoppers can select. Separate values with commas.")}
      </small>
      <div className="template-buttons">
        {templates[category].map((group) => {
          const index = rows.findIndex((row) => row.name === group.name);
          const active = index !== -1;
          const Icon = active ? Check : Plus;
          return (
            <button
              type="button"
              key={group.name}
              aria-label={t(group.name)}
              aria-pressed={active}
              disabled={!active && rows.length >= 8}
              className="inline"
              onClick={() =>
                active
                  ? remove(index)
                  : onChange([...rows, draft(group, category)])
              }
            >
              <Icon size={17} />
              <span>
                {t(group.name)}
                <small>
                  {(active ? parseDraft(rows[index]) : group).values.map(
                    (v, i) => (
                      <bdi key={i}>{t(v)}</bdi>
                    ),
                  )}
                </small>
              </span>
            </button>
          );
        })}
        <button
          className="inline custom-option"
          type="button"
          disabled={rows.length >= 8}
          onClick={() =>
            onChange([
              ...rows,
              { name: "", values: "", initial: "", custom: true },
            ])
          }
        >
          <Plus size={15} />
          {t("Custom option")}
        </button>
      </div>
      {rows.map((row, index) => {
        const group = parseDraft(row);
        return (
          <div className="option-editor-row" key={index}>
            <div className="between">
              {row.custom ? (
                <label>
                  {t("Option name")}
                  <input
                    value={row.name}
                    dir="auto"
                    maxLength={100}
                    onChange={(e) => change(index, { name: e.target.value })}
                  />
                </label>
              ) : (
                <strong>{t(group.name)}</strong>
              )}
              <button
                type="button"
                className="icon"
                aria-label={t("Remove") + " " + t(row.name || "Custom option")}
                onClick={() => remove(index)}
              >
                <X size={17} />
              </button>
            </div>
            <div className="pair">
              <label>
                {t("Values")}
                <input
                  dir="auto"
                  value={row.values}
                  placeholder={t("Small, Medium, Large")}
                  onChange={(e) =>
                    change(index, {
                      values: e.target.value,
                      initial: parseDraft({ ...row, values: e.target.value })
                        .initial,
                    })
                  }
                />
              </label>
              <label>
                {t("Default selection")}
                <select
                  value={group.initial}
                  disabled={!group.values.length}
                  onChange={(e) => change(index, { initial: e.target.value })}
                >
                  {group.values.map((v, i) => (
                    <option key={i} value={v}>
                      {t(v)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="option-preview inline">
              {group.values.map((v, i) => (
                <bdi
                  key={i}
                  className={v === group.initial ? "is-default" : ""}
                >
                  {t(v)}
                </bdi>
              ))}
            </div>
          </div>
        );
      })}
      {invalid && (
        <p className="warning" role="alert">
          {t(
            "Use distinct option names and 1 to 32 unique values per option. Keep each under 101 characters.",
          )}
        </p>
      )}
    </fieldset>
  );
}
