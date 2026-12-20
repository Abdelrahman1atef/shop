import { useLocale } from "../../../../core/i18n";
import { catalog, type Choice } from "../../data/model/responses/market_preview";

export function Selector({
  choice,
  change,
}: {
  choice: Choice;
  change: (c: Choice) => void;
}) {
  const { t } = useLocale();
  const p = catalog[choice.product];
  const groups = [
    { label: p.option, options: p.values, key: "value" },
    { label: "Format", options: p.formats, key: "format" },
    {
      label: "Package",
      options: ["Single", t("Pack of") + " " + p.pack],
      key: "pack",
    },
  ] as const;
  return (
    <div className="stack">
      {groups.map((g) => (
        <div
          role="group"
          aria-label={t(g.label)}
          className="mk-actions"
          key={g.key}
        >
          <strong>{t(g.label)}</strong>
          {g.options.map((v, i) => (
            <button
              key={v}
              className="secondary"
              aria-pressed={Number(choice[g.key]) === i}
              onClick={() =>
                change({ ...choice, [g.key]: g.key === "pack" ? !!i : i })
              }
            >
              {t(v)}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
