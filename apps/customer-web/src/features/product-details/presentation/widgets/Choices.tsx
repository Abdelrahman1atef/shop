import { useLocale } from "@shop/core/i18n";
import { groupAvailability } from "@shop/shared/domain/availability";
import {
  optionsFor,
  type Selection,
} from "@shop/shared/domain/options";
import type { Offer } from "@shop/shared/domain/offers";
import type { Product } from "@shop/shared/domain/shop";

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

/**
 * The option grid. When the listing counts its own sizes, each value says how many the shelf
 * holds and a value the shelf does not hold at all cannot be chosen — the buyer learns that on
 * the page instead of at the cart. A listing that carries no per-value counts shows the plain
 * options it always did, because it has no more to say than that.
 */
export function Choices({
  p,
  offer,
  selected,
  onChange,
}: {
  p: Product;
  /** The listing the page is showing: its counts are the ones that apply. */
  offer?: Offer;
  selected: Selection;
  onChange: (s: Selection) => void;
}) {
  const { t, number } = useLocale();
  return optionsFor(p).map((group) => {
    const counts = groupAvailability(p, offer, group.name);
    const counted = Object.keys(offer?.variantStock ?? {}).some((key) =>
      key.startsWith(group.name + "="),
    );
    // The shade grid is eight narrow cells, so it carries the count alone; every other group
    // has the room to say a value is gone in words.
    const shades =
      group.name === "Shade" &&
      group.values.length <= 8 &&
      group.values.every((value) => value.length <= 4);
    return (
      <fieldset className="choice" key={group.name}>
        <legend>
          {t(group.name)} <span>{t(selected[group.name])}</span>
        </legend>
        <div className={shades ? "choice-list shades" : "choice-list"}>
          {group.values.map((value) => {
            const units = counts.get(value) ?? 0;
            const gone = counted && units === 0;
            const stockId = `${group.name}-${value}-stock`;
            return (
              /* The wrapper is `display: contents`, so the label stays the item the row lays
                 out; the count it describes sits beside it, out of the label, so the option's
                 name stays the option and the count is a description of it. */
              <div className="choice-item" key={value}>
                <label className={gone ? "choice-gone" : undefined}>
                  <input
                    type="radio"
                    name={group.name}
                    value={value}
                    checked={selected[group.name] === value}
                    disabled={gone}
                    aria-describedby={counted ? stockId : undefined}
                    onChange={() => onChange({ ...selected, [group.name]: value })}
                  />
                  <span>
                    {Object.hasOwn(swatches, value) && (
                      <i style={{ backgroundColor: swatches[value] }} />
                    )}
                    <bdi>{t(value)}</bdi>
                    {counted && (
                      <small
                        className={gone ? "sold-out" : "stock-count"}
                        aria-hidden="true"
                      >
                        {gone && !shades ? t("Out of stock") : number(units)}
                      </small>
                    )}
                  </span>
                </label>
                {counted && (
                  <p id={stockId} className="sr-only">
                    {gone
                      ? t("Out of stock")
                      : t("{{count}} in stock", { count: number(units) })}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
    );
  });
}
