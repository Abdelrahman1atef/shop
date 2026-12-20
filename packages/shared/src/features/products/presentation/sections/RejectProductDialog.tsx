import { useState } from "react";
import { useLocale } from "@shop/core/i18n";
import { Dialog } from "../../../../presentation/widgets/AppDialog";
import { useShop } from "../../../../state/use_shop";
import type { Product, Role } from "../../../../domain/shop";

export function RejectProductDialog({
  product,
  role,
  close,
}: {
  product: Product;
  role: Role;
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
              { type: "review", role, target: product, approve: false, note },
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
