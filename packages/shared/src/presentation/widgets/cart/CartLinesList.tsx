import { Minus, Plus, Trash2 } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { LineOptions, Photo } from "@shop/core/ui";
import { configuredName } from "../../../domain/options";
import type { CartLine } from "../../../domain/cart";
import { useShop } from "../../../state/use_shop";

export function CartLinesList({
  lines,
  editable = true,
}: {
  lines: CartLine[];
  editable?: boolean;
}) {
  const { t, label, money, number } = useLocale();
  const { send } = useShop();
  const checkout = !editable;
  return (
    <div className="stack cart-items">
      {lines.map((line) => {
        const change = (value: number) =>
          send({
            type: "quantity",
            id: line.id,
            options: line.options,
            value,
            packSize: line.packSize,
          });
        if (line.status !== "Published" || !line.valid)
          return (
            <div key={line.key} className="between">
              <p className="warning">{t("Product unavailable")}</p>
              {!checkout && (
                <button className="secondary" onClick={() => change(0)}>
                  {t("Remove")}
                </button>
              )}
            </div>
          );
        const bad = !line.available || line.quantity > line.limit;
        return (
          <div key={line.key} className="line cart-line">
            <Photo image={line.image} photos={line.photos} sizes="96px" />
            <div>
              <strong>
                {configuredName(label(line), line.options)}{" "}
                {checkout && "× " + number(line.quantity)}
              </strong>
              <LineOptions options={line.options} packSize={line.packSize} />
              <small>
                <bdi>{money(line.price)}</bdi> ·{" "}
                {t(line.packSize ? "per pack" : "per unit")}
              </small>
              {bad && <p className="warning">{t("Unavailable quantity")}</p>}
              {!checkout && (
                <div className="inline">
                  <div className="stepper inline">
                    <button
                      aria-label={t("Decrease quantity")}
                      disabled={
                        line.quantity <= 1 || line.limit < 1 || !line.available
                      }
                      onClick={() =>
                        change(Math.min(line.limit, line.quantity - 1))
                      }
                    >
                      <Minus size={15} />
                    </button>
                    {number(line.quantity)}
                    <button
                      disabled={line.quantity >= line.limit || bad}
                      aria-label={t("Increase quantity")}
                      onClick={() => change(line.quantity + 1)}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                  <button
                    className="icon"
                    aria-label={[
                      t("Remove"),
                      configuredName(label(line), line.options),
                      ...(line.packSize ? [t("Pack of"), line.packSize] : []),
                      ...Object.values(line.options).map((value) => t(value)),
                    ].join(" ")}
                    onClick={() => change(0)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              )}
            </div>
            <bdi>{money(line.price * line.quantity)}</bdi>
          </div>
        );
      })}
    </div>
  );
}
