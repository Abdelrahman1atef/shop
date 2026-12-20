import { useState } from "react";
import { Bookmark, Plus } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../state/use_shop";
import { Dialog } from "./AppDialog";
import { defaults } from "../../domain/options";
import type { Product } from "../../domain/shop";

/**
 * Puts a product on one of the person's own lists, or on a new one. The product goes on with the
 * configuration shown on the page, so the list means the same thing the page did.
 */
export function AddToListDialog({
  product,
  quantity = 1,
  close,
}: {
  product: Product;
  quantity?: number;
  close: () => void;
}) {
  const { shop, send } = useShop();
  const { t } = useLocale();
  const [name, setName] = useState("");
  const add = (listId: string) =>
    send(
      {
        type: "listAdd",
        listId,
        id: product.id,
        offerId: product.offers?.[0]?.id,
        options: defaults(product),
        quantity,
      },
      "Added to list",
    ) && close();
  const create = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = crypto.randomUUID();
    if (send({ type: "listCreate", id, name: trimmed }, "List created")) {
      add(id);
    }
  };
  return (
    <Dialog title={t("Add to list")} close={close}>
      <div className="stack">
        {shop.lists.length > 0 && (
          <div className="stack">
            {shop.lists.map((list) => (
              <button key={list.id} className="secondary" onClick={() => add(list.id)}>
                <Bookmark size={17} />
                {list.name}
              </button>
            ))}
          </div>
        )}
        <form
          className="inline"
          onSubmit={(event) => {
            event.preventDefault();
            create();
          }}
        >
          <input
            className="grow"
            value={name}
            placeholder={t("New list name")}
            aria-label={t("New list name")}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
          />
          <button className="primary" disabled={!name.trim()}>
            <Plus size={17} />
            {t("Create and add")}
          </button>
        </form>
      </div>
    </Dialog>
  );
}
