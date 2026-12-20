import { useState } from "react";
import { catalog, suppliers } from "../../data/model/responses/market_preview";
import { useLocale } from "../../../../core/i18n/index";
import { useMarket } from "../widgets/market";
import { Records } from "../widgets/Records";
import { MarketDesk } from "../sections/MarketDeskSection";
const groups: Record<string, string[]> = {
  marketing: [
    "Campaigns",
    "Coupons",
    "Loyalty points",
    "Home banners",
    "Procedure kits",
    "Notifications",
  ],
  content: ["Articles", "Workshops", "Store pages"],
  operations: ["Delivery zones", "Coverage", "Support"],
  governance: ["Permissions", "Settings", "Activity history"],
};
export function MarketAdminView() {
  return (
    <MarketDesk admin>
      {(page) =>
        page === "applications" ? (
          <Applications />
        ) : page === "catalog" ? (
          <Catalog />
        ) : (
          <Modules page={page} />
        )
      }
    </MarketDesk>
  );
}
function Decision({
  decide,
  verification = false,
}: {
  decide: (approve: boolean, note: string) => void;
  verification?: boolean;
}) {
  const { t } = useLocale();
  const [note, write] = useState("");
  const [checked, set] = useState<string[]>([]);
  const documents = [
    "Business registration",
    "Tax document",
    "Device documentation",
  ];
  return (
    <div className="stack">
      {verification &&
        documents.map((doc, i) => (
          <label key={doc}>
            <input
              type="checkbox"
              checked={checked.includes(doc)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...checked, doc]
                    : checked.filter((v) => v !== doc),
                )
              }
            />{" "}
            {t(doc)} · DEMO-0{i + 1}
          </label>
        ))}
      <label className="stack">
        {t("Feedback for supplier")}
        <textarea
          maxLength={240}
          value={note}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <div className="mk-actions">
        <button
          className="primary"
          disabled={verification && checked.length !== documents.length}
          onClick={() => decide(true, note)}
        >
          {t("Approve")}
        </button>
        <button
          className="secondary"
          disabled={!note.trim()}
          onClick={() => decide(false, note)}
        >
          {t("Reject")}
        </button>
      </div>
    </div>
  );
}
function Applications() {
  const { data, update } = useMarket();
  const { t } = useLocale();
  return (
    <>
      <Records
        title="Supplier applications"
        rows={Object.entries(data.applications).map(([name, status], i) => ({
          id: name,
          name,
          status,
          detail: "APP-10" + i + " · " + t("Cairo"),
          view:
            status === "Pending" ? (
              <Decision
                verification
                decide={(approve, note) =>
                  update((d) => {
                    const action = approve ? "Approved" : "Rejected";
                    d.applications[name] = action;
                    d.feedback[name] = note;
                    d.log.unshift({ action, scope: "Kelancare", target: name });
                  }, "Review saved")
                }
              />
            ) : (
              <p>{data.feedback[name] || t("Review completed")}</p>
            ),
        }))}
      />
      <Records
        title="Suppliers"
        rows={suppliers.map((s, i) => ({
          id: s.name,
          name: s.name,
          status: "Active",
          detail: "★ " + s.rating + " · " + t(data.profiles[i].area),
          view: (
            <a className="text-link" href={"/#/market/suppliers/" + i}>
              {t("View store")}
            </a>
          ),
        }))}
      />
    </>
  );
}
function Catalog() {
  const { data, update } = useMarket();
  const { t } = useLocale();
  return (
    <>
      <Records
        title="Catalog reviews"
        rows={data.submissions.map((s, i) => ({
          id: String(data.submissions.length - i),
          name: s.name,
          detail: suppliers[s.seller].name + " · " + s.ref,
          status: s.status,
          view: (
            <>
              <p>
                {s.brand} · {t(s.category)} · {s.spec}
              </p>
              <p>
                GTIN {s.gtin} · {s.document}
              </p>
              {catalog.some((p) => p.ref === s.ref || p.gtin === s.gtin) && (
                <p className="warning">{t("Possible duplicate")}</p>
              )}
              {s.status === "Pending" ? (
                <Decision
                  decide={(approve, note) =>
                    update((d) => {
                      const action = approve ? "Approved" : "Rejected";
                      d.submissions[i] = { ...s, status: action, note };
                      d.log.unshift({
                        scope: suppliers[s.seller].name,
                        target: s.name,
                        action,
                      });
                    }, "Review saved")
                  }
                />
              ) : (
                <p>{t(s.note)}</p>
              )}
            </>
          ),
        }))}
      />
      <Records
        title="Master products"
        rows={catalog.map((p) => ({
          id: p.ref,
          name: t(p.name),
          detail: p.brand + " · " + t(p.category),
          status: "Approved",
          view: (
            <p>
              {p.ref} · {p.gtin} · {t(p.spec)} · {t(p.option)} ·{" "}
              {p.values.map((v) => t(v)).join(" / ")} ·{" "}
              {p.formats.map((v) => t(v)).join(" / ")}
            </p>
          ),
        }))}
      />
    </>
  );
}
function Modules({ page }: { page: string }) {
  const { data } = useMarket();
  const { t } = useLocale();
  return (
    <>
      {page === "governance" && (
        <Records
          title="Activity history"
          rows={data.log.map((l, i) => ({
            id: String(i),
            name: l.target,
            detail: t(l.scope),
            status: l.action,
          }))}
        />
      )}
      <Records
        title="Marketplace"
        rows={groups[page].map((name, i) => ({
          id: String(i),
          name: t(name),
          status: i ? "Active" : "Pending",
          detail: t(["Spring collection", "Clinic essentials", "Cairo"][i % 3]),
          view: <p>{t("Design sample · No changes will be published.")}</p>,
        }))}
      />
    </>
  );
}
