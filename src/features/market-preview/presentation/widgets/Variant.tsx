import { useLocale } from "../../../../core/i18n";
import { catalog, type Choice } from "../../data/model/responses/market_preview";

export function Variant({ choice }: { choice: Choice }) {
  const { t } = useLocale();
  const p = catalog[choice.product];
  return (
    <bdi>
      {t(p.values[choice.value])} · {t(p.formats[choice.format])} ·{" "}
      {choice.pack ? t("Pack of") + " " + p.pack : t("Single")}
    </bdi>
  );
}
