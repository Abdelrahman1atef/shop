import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import "../styles/pagination.css";

/** The page size a list remembers, so a choice made once holds for that list. */
export function usePageSize(
  key: string,
  initial = 25,
): [number, (size: number) => void] {
  const storageKey = "pagination." + key;
  const [size, setSize] = useState(() => {
    try {
      const stored = Number(localStorage.getItem(storageKey));
      return stored > 0 ? stored : initial;
    } catch {
      return initial;
    }
  });
  const choose = (next: number) => {
    setSize(next);
    try {
      localStorage.setItem(storageKey, String(next));
    } catch {
      /* remembering the choice is a convenience, not a requirement */
    }
  };
  return [size, choose];
}

/**
 * The page numbers to draw: every page while there are few, and around the current one with a
 * gap where pages are skipped, always keeping the first and the last reachable.
 */
export function pageItems(page: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index);
  const items: (number | "gap")[] = [0];
  const start = Math.max(1, page - 1);
  const end = Math.min(pages - 2, page + 1);
  if (start > 1) items.push("gap");
  for (let index = start; index <= end; index++) items.push(index);
  if (end < pages - 2) items.push("gap");
  items.push(pages - 1);
  return items;
}

/** The last page a total allows, never below the first. */
export function lastPage(total: number, pageSize: number) {
  return Math.max(0, Math.ceil(total / pageSize) - 1);
}

/**
 * One pagination control for every list in every app: the visible range and the total, first,
 * previous, numbered pages with gaps, next and last, and an optional page-size selector.
 *
 * The page is clamped to the last page that exists, so a list that shrank under the reader lands
 * on real rows instead of an empty page with a valid total, and focus follows the current page
 * button so a keyboard user is never dropped back to the top of the document.
 */
export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
  pageSizeOptions = [10, 25, 50, 100],
  label,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  onPageSize?: (size: number) => void;
  pageSizeOptions?: number[];
  label?: string;
}) {
  const { t, rtl } = useLocale();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(page, 0), pages - 1);
  const number = new Intl.NumberFormat(rtl ? "ar-EG" : "en-GB");
  const nav = useRef<HTMLElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (page > current) {
      moved.current = true;
      onPage(current);
    }
  }, [page, current, onPage]);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const button = nav.current?.querySelector<HTMLElement>(
      `[data-page="${current}"]`,
    );
    (button ?? nav.current)?.focus();
  }, [current]);
  if (!total) return null;
  // A single page needs no control, and a size the caller did not list still shows as itself,
  // so the select can never claim a size the list is not using.
  if (pages <= 1) return null;
  const sizes = pageSizeOptions.includes(pageSize)
    ? pageSizeOptions
    : [...pageSizeOptions, pageSize].sort((a, b) => a - b);
  const first = current * pageSize + 1;
  const last = Math.min(total, (current + 1) * pageSize);
  return (
    <nav
      className="pagination"
      aria-label={label ?? t("Pages")}
      ref={nav}
      tabIndex={-1}
    >
      <p className="pagination-range">
        {t("Showing")} <bdi dir="ltr">{number.format(first)}</bdi>
        {"–"}
        <bdi dir="ltr">{number.format(last)}</bdi> {t("of")}{" "}
        <bdi dir="ltr">{number.format(total)}</bdi>
      </p>
      <div className="pagination-pages">
        <button
          type="button"
          className="icon"
          aria-label={t("First page")}
          disabled={current === 0}
          onClick={() => onPage(0)}
        >
          <ChevronsLeft className="direction" size={16} />
        </button>
        <button
          type="button"
          className="icon"
          aria-label={t("Previous page")}
          disabled={current === 0}
          onClick={() => onPage(current - 1)}
        >
          <ChevronLeft className="direction" size={16} />
        </button>
        {pageItems(current, pages).map((item, index) =>
          item === "gap" ? (
            <span
              key={"gap-" + index}
              className="pagination-gap"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <button
              type="button"
              key={item}
              data-page={item}
              className={item === current ? "page current" : "page"}
              aria-current={item === current ? "page" : undefined}
              aria-label={t("Page") + " " + number.format(item + 1)}
              onClick={() => onPage(item)}
            >
              {number.format(item + 1)}
            </button>
          ),
        )}
        <button
          type="button"
          className="icon"
          aria-label={t("Next page")}
          disabled={current >= pages - 1}
          onClick={() => onPage(current + 1)}
        >
          <ChevronRight className="direction" size={16} />
        </button>
        <button
          type="button"
          className="icon"
          aria-label={t("Last page")}
          disabled={current >= pages - 1}
          onClick={() => onPage(pages - 1)}
        >
          <ChevronsRight className="direction" size={16} />
        </button>
      </div>
      {onPageSize && (
        <label className="pagination-size">
          {t("Rows per page")}
          <select
            value={pageSize}
            aria-label={t("Rows per page")}
            onChange={(event) => onPageSize(Number(event.target.value))}
          >
            {sizes.map((option) => (
              <option key={option} value={option}>
                {number.format(option)}
              </option>
            ))}
          </select>
        </label>
      )}
    </nav>
  );
}
