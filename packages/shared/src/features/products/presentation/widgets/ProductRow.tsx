import { Check, Eye, EyeOff, PenLine } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Photo } from "@shop/core/ui";
import { optionsFor } from "../../../../domain/options";
import { useShop } from "../../../../state/use_shop";
import type { Product, Role } from "../../../../domain/shop";

export function ProductRow({
  product: p,
  role,
  paused,
  onEdit,
  onReject,
}: {
  product: Product;
  role: Role;
  paused: boolean;
  onEdit: () => void;
  onReject: () => void;
}) {
  const { t, label, money, number } = useLocale();
  const { shop, send } = useShop();
  const admin = role === "admin";
  const pending = admin && p.status === "Pending";
  // The row's own supplier, not one fixed name: a product's supplier is the one on its lead
  // offer, and the demo registry holds four built-in sellers and as many more as the seed adds.
  const supplierId = p.offers?.[0]?.supplier;
  const supplier =
    shop.suppliers?.find((entry) => entry.id === supplierId)?.name ??
    supplierId ??
    t("Supplier");
  // The category may be missing on an imported record; the row degrades instead of throwing.
  const category = shop.categories.find((entry) => entry.id === p.category);
  // The price the customer sees: a product with a pack is sold at its pack price.
  const price = p.pack ? p.pack.price : p.price;
  const original = p.pack ? p.pack.original : p.original;
  const blocked = admin
    ? p.status === "Rejected"
    : paused ||
      p.status === "Hidden" ||
      (p.status === "Pending" && !shop.settings.review);
  return (
    <div className="record">
      <div className="inline item">
        <Photo image={p.image} photos={p.photos} sizes="96px" missing={p.photoMissing} />
        <div>
          <strong>
            <bdi>{label(p)}</bdi>
          </strong>
          <small>
            <bdi>{p.id}</bdi> · <bdi>{p.brand}</bdi>
            {admin && p.owner === "supplier" && <> · <bdi>{supplier}</bdi></>}
            {category && <> · <bdi>{label(category)}</bdi></>}
          </small>
          {p.pack && (
            <small>
              {t("Pack of")} {number(p.pack.size)} ·{" "}
              {t("Unit price")} <bdi>{money(p.price)}</bdi>
            </small>
          )}
          {pending &&
            optionsFor(p).map((group) => (
              <small key={group.name}>
                <strong>{t(group.name)}</strong>{" "}
                {group.values.map((value) => t(value)).join(" / ")}
              </small>
            ))}
          {p.note && <small className="reason">{t(p.note)}</small>}
        </div>
      </div>
      <div>
        <bdi>{money(price)}</bdi>
        {original && (
          <small>
            <del>{money(original)}</del>
          </small>
        )}
        {p.pack && <small className="muted">{t("Pack price")}</small>}
      </div>
      <span>
        {number(p.stock)}
        <span className="mobile"> {t("in stock")}</span>
      </span>
      <span className={"pill " + p.status}>{t(p.status)}</span>
      <div className="inline operations">
        {pending ? (
          <>
            <button
              className="primary"
              onClick={() =>
                send(
                  { type: "review", role, target: p, approve: true },
                  "Product approved",
                )
              }
            >
              <Check size={16} />
              {t("Approve")}
            </button>
            <button className="reject" onClick={onReject}>
              {t("Reject")}
            </button>
          </>
        ) : blocked ? (
          "—"
        ) : (
          <>
            <button className="inline" onClick={onEdit}>
              <PenLine size={16} />
              {t("Edit")}
            </button>
            {admin && (
              <button
                className="inline"
                onClick={() =>
                  send({ type: "visibility", role, target: p }, "Product saved")
                }
              >
                {p.status === "Hidden" ? (
                  <Eye size={16} />
                ) : (
                  <EyeOff size={16} />
                )}
                {t(p.status === "Hidden" ? "Show" : "Hide")}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
