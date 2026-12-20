import { useState, type ReactNode } from "react";
import { useLocale } from "../../../../core/i18n/index";
import { Badge } from "../../../../core/ui/index";
import { Dialog } from "../../../../shared/presentation/widgets/AppDialog";
export type Row = {
  id: string;
  name: string;
  detail: string;
  status: string;
  view?: ReactNode;
};
export function Records({
  rows,
  title,
  bulk,
}: {
  rows: Row[];
  title: string;
  bulk?: (ids: string[]) => void;
}) {
  const { t } = useLocale();
  const [q, search] = useState("");
  const [status, filter] = useState("");
  const [sort, order] = useState("");
  const [page, go] = useState(0);
  const [selected, select] = useState<string[]>([]);
  const [id, open] = useState("");
  const current = rows.find((r) => r.id === id);
  const filtered = rows.filter(
    (r) =>
      (!status || r.status === status) &&
      [r.name, r.id, r.detail, t(r.status)]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  if (sort)
    filtered.sort(
      (a, b) => a.name.localeCompare(b.name) * (sort === "asc" ? 1 : -1),
    );
  const last = Math.max(0, Math.ceil(filtered.length / 5) - 1);
  const offset = Math.min(page, last);
  const visible = filtered.slice(offset * 5, offset * 5 + 5);
  const chosen = filtered.filter((r) => selected.includes(r.id));
  const reset = () => {
    go(0);
    select([]);
  };
  return (
    <section className="mk-panel stack">
      <div className="between">
        <h2>
          {t(title)} · {filtered.length}
        </h2>
        <div className="mk-actions">
          <input
            type="search"
            aria-label={t("Search") + " " + t(title)}
            placeholder={t("Search")}
            value={q}
            onChange={(e) => {
              search(e.target.value);
              reset();
            }}
          />
          <select
            aria-label={t("Status")}
            value={status}
            onChange={(e) => {
              filter(e.target.value);
              reset();
            }}
          >
            <option value="">{t("All")}</option>
            {[...new Set([...rows.map((r) => r.status), status])]
              .filter(Boolean)
              .map((v) => (
                <option key={v} value={v}>
                  {t(v)}
                </option>
              ))}
          </select>
          <select
            aria-label={t("Sort")}
            onChange={(e) => {
              order(e.target.value);
              go(0);
            }}
          >
            <option value="">{t("Default")}</option>
            <option value="asc">A–Z</option>
            <option value="desc">Z–A</option>
          </select>
        </div>
      </div>
      {!!chosen.length && (
        <div className="mk-actions">
          <button className="secondary" onClick={() => open("*")}>
            {t("Review selected")} ({chosen.length})
          </button>
          {bulk && (
            <button
              className="secondary"
              onClick={() => {
                bulk(chosen.map((r) => r.id));
                select([]);
              }}
            >
              {t("Advance selected shipments")}
            </button>
          )}
        </div>
      )}
      {!visible.length ? (
        <p role="status">{t("No matching records.")}</p>
      ) : (
        <div className="mk-scroll">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label={t("Select page")}
                    checked={visible.every((r) => selected.includes(r.id))}
                    onChange={(e) =>
                      select([
                        ...selected.filter(
                          (id) => !visible.some((r) => r.id === id),
                        ),
                        ...(e.target.checked ? visible.map((r) => r.id) : []),
                      ])
                    }
                  />
                </th>
                <th>{t("Name")}</th>
                <th>{t("Details")}</th>
                <th>{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={t("Select") + " " + r.name}
                      checked={selected.includes(r.id)}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...selected, r.id]
                            : selected.filter((i) => i !== r.id),
                        )
                      }
                    />
                  </td>
                  <td>
                    <button className="text-link" onClick={() => open(r.id)}>
                      {r.name}
                    </button>
                  </td>
                  <td>{r.detail}</td>
                  <td>
                    <Badge status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {last > 0 && (
        <div className="mk-actions">
          <button disabled={!offset} onClick={() => go(offset - 1)}>
            {t("Previous")}
          </button>
          {offset + 1} / {last + 1}
          <button disabled={offset === last} onClick={() => go(offset + 1)}>
            {t("Next")}
          </button>
        </div>
      )}
      {(current || id === "*") && (
        <Dialog
          title={current?.name ?? t("Review selected")}
          close={() => open("")}
        >
          {(current ? [current] : chosen).map((r) => (
            <div className="stack" key={r.id}>
              {!current && <strong>{r.name}</strong>}
              <div className="between">
                {r.detail}
                <Badge status={r.status} />
              </div>
              {current && r.view}
            </div>
          ))}
        </Dialog>
      )}
    </section>
  );
}
