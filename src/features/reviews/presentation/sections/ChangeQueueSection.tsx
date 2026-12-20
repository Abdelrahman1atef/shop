import { useState } from "react";
import { Check } from "lucide-react";
import { contentLabel } from "../../../../shared/domain/content";
import type { Role, StoreChange } from "../../../../shared/domain/shop";
import { Photo } from "../../../../core/ui";
import { useLocale } from "../../../../core/i18n/index";
import { useShop } from "../../../../shared/state/use_shop";

function ChangeDetails({ change }: { change: StoreChange }) {
  const { t } = useLocale();
  const { shop } = useShop();
  if (change.type === "category") {
    const c = change.item;
    const current = shop.categories.find((existing) => existing.id === c.id);
    return (
      <div className="stack">
        {current && (
          <small>
            {t("Current category")} · <bdi>{current.name}</bdi> ·{" "}
            <bdi>{current.ar}</bdi>
          </small>
        )}
        <div className="inline">
          <Photo image={c.image} />
          <div>
            <strong>
              <bdi>{c.name}</bdi> · <bdi>{c.ar}</bdi>
            </strong>
            <small>
              {t("Product option template")} · {t(c.template)}
            </small>
            <small>{t(c.listed ? "In navigation" : "Hidden")}</small>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div
      lang={change.language}
      dir={change.language === "ar" ? "rtl" : "ltr"}
      className="change-copy"
    >
      <h3>{change.copy.title}</h3>
      <p>{change.copy.intro}</p>
      <p>{change.copy.body}</p>
    </div>
  );
}

export function ChangeQueueSection({
  role,
  kind,
}: {
  role: Role;
  kind?: StoreChange["type"];
}) {
  const { shop, send } = useShop();
  const { t } = useLocale();
  const [reason, setReason] = useState("");
  const [rejecting, reject] = useState("");
  const proposals = shop.proposals.filter((p) =>
    role === "admin" ? !p.rejection : p.change.type === kind,
  );
  if (!proposals.length) return null;
  return (
    <section className="stack change-queue">
      <h2>{t(role === "admin" ? "Store changes" : "My submissions")}</h2>
      {proposals.map(({ change, id, rejection }) => (
        <article key={id} className="panel stack change-card">
          <div className="between">
            <strong>
              {change.type === "category"
                ? t(change.item.version ? "Edit category" : "Add category")
                : t(contentLabel(change.page, shop.pages, change.language)) +
                  " · " +
                  (change.language === "ar" ? "العربية" : "English")}
            </strong>
            <span className={"pill " + (rejection ? "Rejected" : "Pending")}>
              {t(rejection ? "Rejected" : "Pending review")}
            </span>
          </div>
          <ChangeDetails change={change} />
          {rejection && role === "supplier" && (
            <div className="between">
              <p className="reason">
                <bdi>{rejection}</bdi>
              </p>
              <button
                className="text-link"
                onClick={() => send({ type: "dismissChange", role, id })}
              >
                {t("Dismiss")}
              </button>
            </div>
          )}
          {role === "admin" &&
            (rejecting === id ? (
              <div className="stack">
                <label className="stack">
                  {t("Feedback for supplier")}
                  <textarea
                    dir="auto"
                    maxLength={300}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <div className="inline">
                  <button className="secondary" onClick={() => reject("")}>
                    {t("Cancel")}
                  </button>
                  <button
                    className="primary"
                    disabled={!reason.trim()}
                    onClick={() =>
                      send(
                        { type: "decideChange", role, id, rejection: reason },
                        "Change rejected",
                      )
                    }
                  >
                    {t("Confirm rejection")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="inline">
                <button
                  className="primary"
                  onClick={() =>
                    send({ type: "decideChange", role, id }, "Change approved")
                  }
                >
                  <Check size={16} />
                  {t("Approve")}
                </button>
                <button
                  className="reject"
                  onClick={() => {
                    reject(id);
                    setReason("");
                  }}
                >
                  {t("Reject")}
                </button>
              </div>
            ))}
        </article>
      ))}
    </section>
  );
}
