import { useState } from "react";
import { useLocale } from "../../../../core/i18n";
import { Dialog } from "../../../../shared/presentation/widgets/AppDialog";
import { useShop } from "../../../../shared/state/use_shop";
import type { Product } from "../../../../shared/domain/shop";

export function RejectProductDialog({
  product,
  close,
}: {
  product: Product;
  close: () => void;
}) {
  const { t, label } = useLocale();
  const { send } = useShop();
  const [note, write] = useState("");
  return (
    <Dialog title={t("Reject product")} close={close}>
      <strong>{label(product)}</strong>
      <label className="stack">
        {t("Feedback for supplier")}
        <textarea
          rows={3}
          value={note}
          maxLength={300}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <button
        className="primary"
        disabled={!note.trim()}
        onClick={() => {
          if (
            send(
              { type: "review", target: product, approve: false, note },
              "Product rejected",
            )
          )
            close();
        }}
      >
        {t("Reject product")}
      </button>
    </Dialog>
  );
}
