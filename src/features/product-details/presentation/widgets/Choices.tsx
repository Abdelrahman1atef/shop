import { useLocale } from "../../../../core/i18n";
import {
  optionsFor,
  type Selection,
} from "../../../../shared/domain/options";
import type { Product } from "../../../../shared/domain/shop";

const swatches: Record<string, string> = {
  A1: "#f1e5cc",
  A2: "#e9d5af",
  A3: "#dec395",
  "A3.5": "#cda575",
  A4: "#b99165",
  B1: "#fff3d4",
  B2: "#f7dfa4",
  D3: "#c8b79e",
  White: "#fff",
  Blue: "#86c7f8",
  Pink: "#f1acb6",
};

export function Choices({
  p,
  selected,
  onChange,
}: {
  p: Product;
  selected: Selection;
  onChange: (s: Selection) => void;
}) {
  const { t } = useLocale();
  return optionsFor(p).map((group) => (
    <fieldset className="choice" key={group.name}>
      <legend>
        {t(group.name)} <span>{t(selected[group.name])}</span>
      </legend>
      <div
        className={
          group.name === "Shade" &&
          group.values.length <= 8 &&
          group.values.every((v) => v.length <= 4)
            ? "choice-list shades"
            : "choice-list"
        }
      >
        {group.values.map((value) => (
          <label key={value}>
            <input
              type="radio"
              name={group.name}
              value={value}
              checked={selected[group.name] === value}
              onChange={() => onChange({ ...selected, [group.name]: value })}
            />
            <span>
              {Object.hasOwn(swatches, value) && (
                <i style={{ backgroundColor: swatches[value] }} />
              )}
              <bdi>{t(value)}</bdi>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  ));
}
