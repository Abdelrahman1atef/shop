import { useState } from "react";
import { suppliers } from "../../data/model/responses/market_preview";
import { useLocale } from "../../../../core/i18n/index";
import { useMarket } from "../widgets/market";
import { Records } from "../widgets/Records";
import { Dialog } from "../../../../shared/presentation/widgets/AppDialog";

const actions = [
  "Purchase",
  "Approve",
  "Catalog",
  "Inventory",
  "Orders",
  "Finance",
  "Team",
  "Support",
];
const roles: Record<string, number[]> = {
  "Individual buyer": [0],
  Student: [0],
  "Clinic owner": [0, 1, 6],
  "Clinic purchaser": [0],
  "Clinic receiver": [4],
  "Supplier owner": [2, 3, 4, 5, 6],
  "Catalog manager": [2],
  "Warehouse employee": [3, 4],
  Accountant: [5],
  "Catalog reviewer": [1, 2],
  "Support agent": [4, 7],
  "Finance reviewer": [5],
  "Super admin": [1, 2, 3, 4, 5, 6, 7],
};
const names = [
  "Dr Salma",
  "Nour",
  "Dr Salma",
  "Yara",
  "Karim",
  "Omar",
  "Nada",
  "Mina",
  "Sara",
  "Amal",
  "Youssef",
  "Rana",
  "Laila",
];
const states = ["Active", "Invited", "Suspended", "Rejected", "Deactivated"];
const people = Object.keys(roles).flatMap((role, i) => {
  const organizations =
    i < 2
      ? ["Personal"]
      : i < 5
        ? ["Pearl Clinic"]
        : i < 9
          ? suppliers.map((s) => s.name)
          : ["Kelancare"];
  return organizations.map((organization, j) => ({
    name: names[i] + (j ? " " + (j + 1) : ""),
    organization,
    role,
    status:
      (
        { 4: states[1], 7: states[2], 8: states[3], 10: states[4] } as Record<
          number,
          string
        >
      )[i] ?? states[0],
  }));
});
export function Directory({ organization }: { organization?: string }) {
  const { t } = useLocale();
  const { data, update } = useMarket();
  const [invite, open] = useState(false);
  const [org, set] = useState(organization ?? "Kelancare");
  const members = [
    ...people,
    ...data.invitations.map((v, i) => ({
      ...v,
      name: "INV-" + (i + 1),
      status: "Invited",
    })),
  ];
  const rows = members
    .map((m, index) => {
      const id = String(index),
        account = data.accounts[m.name] ?? "Active",
        status = data.memberships[id] ?? m.status;
      const granted =
        data.permissions[id] ?? roles[m.role]?.map((i) => actions[i]) ?? [];
      return {
        id,
        name: m.name,
        detail: t(m.organization) + " · " + t(m.role),
        status,
        view: (
          <>
            <label className="stack">
              {t("Account")}
              <select
                disabled={!!organization}
                value={account}
                onChange={(e) =>
                  update((d) => {
                    d.accounts[m.name] = e.target.value;
                    d.log.unshift({
                      scope: "Kelancare",
                      target: m.name,
                      action: e.target.value,
                    });
                  })
                }
              >
                {states.map((s) => (
                  <option key={s} value={s}>
                    {t(s)}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack">
              {t("Membership")}
              <select
                value={status}
                onChange={(e) =>
                  update((d) => {
                    d.memberships[id] = e.target.value;
                    d.log.unshift({
                      scope: m.organization,
                      target: m.name,
                      action: e.target.value,
                    });
                  })
                }
              >
                {states.map((s) => (
                  <option key={s} value={s}>
                    {t(s)}
                  </option>
                ))}
              </select>
            </label>
            <strong>{t("Permission preview")}</strong>
            <div className="mk-permissions">
              {actions.map((a) => (
                <label key={a}>
                  <input
                    type="checkbox"
                    disabled={account !== "Active" || status !== "Active"}
                    checked={
                      status === "Active" &&
                      account === "Active" &&
                      granted.includes(a)
                    }
                    onChange={(e) =>
                      update((d) => {
                        d.permissions[id] = e.target.checked
                          ? [...granted, a]
                          : granted.filter((v) => v !== a);
                        d.log.unshift({
                          scope: m.organization,
                          action: "Permissions updated",
                          target: m.name,
                        });
                      })
                    }
                  />{" "}
                  {t(a)}
                </label>
              ))}
            </div>
            <strong>{t("Activity history")}</strong>
            {data.log
              .filter(
                (l) =>
                  l.target === m.name &&
                  (!organization || l.scope === organization),
              )
              .map((l, i) => (
                <small key={i}>
                  {t(l.scope)} · {t(l.action)}
                </small>
              ))}
          </>
        ),
      };
    })
    .filter(
      (r) => !organization || members[+r.id].organization === organization,
    );
  return (
    <>
      <div className="between">
        <h2>{organization ?? t("People")}</h2>
        <button className="primary" onClick={() => open(true)}>
          {t("Invite member")}
        </button>
      </div>
      <Records title="Users & permissions" rows={rows} />
      {invite && (
        <Dialog title={t("Invite member")} close={() => open(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const role = String(new FormData(e.currentTarget).get("role"));
              if (
                update((d) => {
                  d.invitations.push({ organization: org, role });
                }, "Invitation preview saved. Nothing sent.")
              )
                open(false);
            }}
          >
            <label className="stack">
              {t("Organization")}
              <select
                value={org}
                disabled={!!organization}
                onChange={(e) => set(e.target.value)}
              >
                {[...new Set(people.map((m) => m.organization))].map((v) => (
                  <option key={v} value={v}>
                    {t(v)}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack">
              {t("Role")}
              <select name="role">
                {people
                  .filter((m) => m.organization === org)
                  .map((m) => (
                    <option key={m.role} value={m.role}>
                      {t(m.role)}
                    </option>
                  ))}
              </select>
            </label>
            <button className="primary">{t("Simulate invitation")}</button>
          </form>
        </Dialog>
      )}
    </>
  );
}
