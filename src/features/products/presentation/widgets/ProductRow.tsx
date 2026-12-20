import { Check, Eye, EyeOff, PenLine } from "lucide-react";
import { useLocale } from "../../../../core/i18n";
import { Photo } from "../../../../core/ui";
import { optionsFor } from "../../../../shared/domain/options";
import { useShop } from "../../../../shared/state/use_shop";
import type { Product, Role } from "../../../../shared/domain/shop";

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
  const { t, label, money } = useLocale();
  const { shop, send } = useShop();
  const admin = role === "admin";
  const pending = admin && p.status === "Pending";
  const blocked = admin
    ? p.status === "Rejected"
    : paused ||
      p.status === "Hidden" ||
      (p.status === "Pending" && !shop.settings.review);
  return (
    <div className="record">
      <div className="inline item">
        <Photo image={p.image} />
        <div>
          <strong>
            <bdi>{label(p)}</bdi>
          </strong>
          <small>
            <bdi>{p.id}</bdi> · <bdi>{p.brand}</bdi> ·{" "}
            {admin && p.owner === "supplier" && "Nile Supply · "}
            <bdi>{label(shop.categories.find((c) => c.id === p.category)!)}</bdi>
          </small>
          {p.pack && (
            <small>
              {t("Pack of")} {p.pack.size} · <bdi>{money(p.pack.price)}</bdi>{" "}
              {p.pack.original && <del>{money(p.pack.original)}</del>}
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
        <bdi>{money(p.price)}</bdi>
        {p.original && (
          <small>
            <del>{money(p.original)}</del>
          </small>
        )}
      </div>
      <span>
        {p.stock}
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
                  { type: "review", target: p, approve: true },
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
                  send({ type: "visibility", target: p }, "Product saved")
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
