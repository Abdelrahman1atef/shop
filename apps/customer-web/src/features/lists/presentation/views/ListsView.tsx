import { useState } from "react";
import { Bookmark, Plus, Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { routeNames } from "@shop/core/router/route_names";
import { useShop } from "@shop/shared/state/use_shop";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { listUnits, listValue } from "@shop/shared/domain/lists";
import { Dialog } from "@shop/shared/presentation/widgets/AppDialog";
import "../styles/lists.css";

/** A person's own purchasing lists: create one, open it, or delete it. Personal, never shared. */
export function ListsView() {
  const { shop, send } = useShop();
  const { t, money, number } = useLocale();
  const navigate = useNavigate();
  const { openScope } = useStorefrontNavigation();
  const [name, setName] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const lists = shop.lists;
  const create = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = crypto.randomUUID();
    if (send({ type: "listCreate", id, name: trimmed }, "List created")) {
      setName("");
      navigate(routeNames.customer.list(id));
    }
  };
  const doomed = lists.find((list) => list.id === removing);
  return (
    <div className="shopping-flow stack">
      <h1>{t("My lists")}</h1>
      <p className="muted">
        {t("Lists are yours alone. Nothing here is shared with a clinic or sent for approval.")}
      </p>
      <form
        className="inline list-create"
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
          <Plus size={18} />
          {t("Create list")}
        </button>
      </form>
      {lists.length ? (
        <div className="list-cards">
          {lists.map((list) => (
            <article className="purchase-panel stack list-card" key={list.id}>
              <div className="between">
                <h2>{list.name}</h2>
                <button
                  className="icon danger"
                  aria-label={t("Delete list") + " " + list.name}
                  onClick={() => setRemoving(list.id)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
              <small>
                {t("Items")}: {number(listUnits(list))} ·{" "}
                <bdi>{money(listValue(shop, list))}</bdi>
              </small>
              <button
                className="secondary"
                onClick={() => navigate(routeNames.customer.list(list.id))}
              >
                <Bookmark size={17} />
                {t("Open list")}
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="purchase-panel stack empty-list">
          <strong>{t("No lists yet.")}</strong>
          <small>{t("Save what you buy often, then send the whole list to the cart.")}</small>
          <button className="secondary" onClick={() => openScope("Shop all")}>
            {t("Browse products")}
          </button>
        </div>
      )}
      {doomed && (
        <Dialog title={t("Delete list?")} close={() => setRemoving(null)}>
          <p>
            {t("This removes the list and everything on it. Products in your cart stay.")}
          </p>
          <div className="inline">
            <button
              className="secondary"
              data-autofocus
              onClick={() => setRemoving(null)}
            >
              {t("Keep list")}
            </button>
            <button
              className="danger"
              onClick={() => {
                send({ type: "listDelete", id: doomed.id }, "List deleted");
                setRemoving(null);
              }}
            >
              {t("Delete list")}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
