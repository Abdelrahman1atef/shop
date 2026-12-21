import { useState } from "react";
import { ArrowRight, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useParams } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { Photo } from "@shop/core/ui";
import { useShop } from "@shop/shared/state/use_shop";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { listById, listLines, listValue } from "@shop/shared/domain/lists";
import "../styles/lists.css";

/** One purchasing list: what is on it, how many of each, and the way into the cart. */
export function ListView() {
  const { id = "" } = useParams();
  const { shop, send } = useShop();
  const { t, label, money, number } = useLocale();
  const { openScope, openCart } = useStorefrontNavigation();
  const list = listById(shop.lists, id);
  const [renaming, setRenaming] = useState<string | null>(null);
  if (!list) {
    return (
      <div className="shopping-flow stack">
        <h1>{t("List unavailable")}</h1>
        <p className="muted">{t("This list is no longer in this browser.")}</p>
        <button className="secondary" onClick={() => openScope("Shop all")}>
          {t("Browse products")}
        </button>
      </div>
    );
  }
  const lines = listLines(shop, list);
  const sendToCart = () => {
    if (send({ type: "listToCart", listId: list.id }, "Added to cart")) openCart();
  };
  return (
    <div className="shopping-flow stack">
      <h1>{list.name}</h1>
      <div className="between muted">
        <span>
          {t("Items")}: {number(lines.reduce((sum, line) => sum + line.item.quantity, 0))}
        </span>
        <bdi>{money(listValue(shop, list))}</bdi>
      </div>
      <div className="purchase-panel stack">
        {lines.length ? (
          lines.map((line) => (
            <div className="line list-line" key={line.key}>
              <Photo image={line.image} photos={line.photos} sizes="96px" />
              <span>
                <bdi>{label(line)}</bdi>
                {!line.available && (
                  <small className="reorder-note">{t("Not available right now")}</small>
                )}
                {line.supplierName && <small>{line.supplierName}</small>}
              </span>
              <div className="inline">
                <button
                  className="icon"
                  aria-label={t("Decrease quantity")}
                  disabled={line.item.quantity <= 1}
                  onClick={() =>
                    send({
                      type: "listQuantity",
                      listId: list.id,
                      key: line.key,
                      quantity: line.item.quantity - 1,
                    })
                  }
                >
                  <Minus size={16} />
                </button>
                <output aria-label={t("Quantity")}>{number(line.item.quantity)}</output>
                <button
                  className="icon"
                  aria-label={t("Increase quantity")}
                  onClick={() =>
                    send({
                      type: "listQuantity",
                      listId: list.id,
                      key: line.key,
                      quantity: line.item.quantity + 1,
                    })
                  }
                >
                  <Plus size={16} />
                </button>
                <button
                  className="icon danger"
                  aria-label={t("Remove") + " " + label(line)}
                  onClick={() =>
                    send({ type: "listRemove", listId: list.id, key: line.key })
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <bdi>{money(line.price * line.item.quantity)}</bdi>
            </div>
          ))
        ) : (
          <div className="stack">
            <strong>{t("This list is empty.")}</strong>
            <small>{t("Add products from any product page.")}</small>
            <button className="secondary" onClick={() => openScope("Shop all")}>
              {t("Browse products")}
            </button>
          </div>
        )}
      </div>
      {renaming === null ? (
        <div className="inline">
          <button
            className="primary"
            disabled={!lines.some((line) => line.available)}
            onClick={sendToCart}
          >
            <ShoppingCart size={18} />
            {t("Add list to cart")}
            <ArrowRight className="direction" size={17} />
          </button>
          <button className="text-link" onClick={() => setRenaming(list.name)}>
            {t("Rename list")}
          </button>
        </div>
      ) : (
        <form
          className="inline"
          onSubmit={(event) => {
            event.preventDefault();
            if (
              send(
                { type: "listRename", id: list.id, name: renaming },
                "List renamed",
              )
            )
              setRenaming(null);
          }}
        >
          <input
            className="grow"
            value={renaming}
            aria-label={t("List name")}
            maxLength={60}
            onChange={(event) => setRenaming(event.target.value)}
          />
          <button className="secondary">{t("Save name")}</button>
          <button type="button" className="text-link" onClick={() => setRenaming(null)}>
            {t("Cancel")}
          </button>
        </form>
      )}
    </div>
  );
}
