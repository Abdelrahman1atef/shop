import { useState } from "react";
import { Check } from "lucide-react";
import { contentLabel } from "../../../../domain/content";
import type { Role, StoreChange } from "../../../../domain/shop";
import { Photo, SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { useLocale } from "@shop/core/i18n";
import { useShop, useShopReload } from "../../../../state/use_shop";
import { useSupplierSession } from "../../../../state/supplier_session";
import { ScreenState } from "../../../../presentation/widgets/ScreenState";
import { useReviewsScreen } from "../../state/use_reviews_screen";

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
          <Photo image={c.image} photos={c.photos} sizes="96px" />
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
  const reload = useShopReload();
  const screen = useReviewsScreen();
  const supplier = useSupplierSession((state) => state.supplier);
  const [reason, setReason] = useState("");
  const [rejecting, reject] = useState("");
  // An admin reviews everything still open. A supplier sees every change it has submitted: the
  // categories and store-pages screens narrow to their own kind, and the reviews screen shows
  // the whole queue rather than claiming there is nothing.
  const proposals =
    screen.status === "success"
      ? screen.proposals.filter((p) =>
          role === "admin"
            ? !p.rejection
            : // A supplier sees the changes it submitted: its own author, and the kind the
              // screen is about when it is about one kind.
              p.author === supplier && (!kind || p.change.type === kind),
        )
      : [];
  return (
    <section className="stack change-queue">
      <h2>{t(role === "admin" ? "Store changes" : "My submissions")}</h2>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading the change queue…")}>
            <SkeletonCards count={2} height={150} />
          </SkeletonGroup>
        }
        empty={
          proposals.length
            ? undefined
            : {
                title: t(
                  role === "admin"
                    ? "No store changes to review."
                    : "You have not submitted any changes yet.",
                ),
              }
        }
        errorTitle={t("We could not load the change queue.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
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
                      send(
                        { type: "decideChange", role, id },
                        "Change approved",
                      )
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
      </ScreenState>
    </section>
  );
}
