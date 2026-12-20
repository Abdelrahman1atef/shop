import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale } from "@shop/core/i18n";

/** Numbered paging for lists that can hold thousands of rows. */
export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const { t } = useLocale();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const first = page * pageSize + 1;
  const last = Math.min(total, (page + 1) * pageSize);
  return (
    <nav className="pager inline" aria-label={t("Pages")}>
      <button
        type="button"
        className="secondary"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft className="direction" size={16} />
        {t("Previous")}
      </button>
      <span className="muted">
        {t("Showing")} {first}–{last} {t("of")} {total} · {t("Page")}{" "}
        {page + 1}/{pages}
      </span>
      <button
        type="button"
        className="secondary"
        disabled={page + 1 >= pages}
        onClick={() => onPage(page + 1)}
      >
        {t("Next")}
        <ChevronRight className="direction" size={16} />
      </button>
    </nav>
  );
}
