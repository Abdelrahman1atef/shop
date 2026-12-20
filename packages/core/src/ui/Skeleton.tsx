import type { ReactNode } from "react";
import "../theme/state.css";

/**
 * Skeletons hold a screen's layout while it loads, so the page does not jump
 * when the data arrives.
 *
 * The label is real text inside the status region rather than an aria-label,
 * because a live region announces its text and not its accessible name. The
 * blocks themselves are hidden from assistive tech, so the label is all that is
 * read. The region is not marked aria-busy: busy defers the announcement until
 * it clears, and this region unmounts instead of clearing.
 */
export function SkeletonGroup({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={"skeleton" + (className ? " " + className : "")}>
      <span className="sr-only" role="status" aria-atomic="true">
        {label}
      </span>
      {children}
    </div>
  );
}

export function Skeleton({
  height = "var(--space-4)",
  width = "100%",
  radius = "var(--radius-sm)",
}: {
  height?: number | string;
  width?: number | string;
  radius?: number | string;
}) {
  return (
    <span
      aria-hidden="true"
      className="skeleton-block"
      style={{ height, width, borderRadius: radius }}
    />
  );
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div className="skeleton-text">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          height="var(--space-3)"
          width={index === lines - 1 ? "62%" : "100%"}
        />
      ))}
    </div>
  );
}

/** The product, category and promotion grids, on the same grid as the content. */
export function SkeletonCards({
  count = 8,
  height = 246,
}: {
  count?: number;
  /** The real card's height, so the grid does not jump when content lands. */
  height?: number;
}) {
  return (
    <div className="grid-cards">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} height={height} radius="var(--radius)" />
      ))}
    </div>
  );
}

/** The record tables in the admin and supplier apps. */
export function SkeletonRows({
  count = 6,
  height = 58,
}: {
  count?: number;
  /** The real record row's height. */
  height?: number;
}) {
  return (
    <div className="skeleton-rows">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} height={height} />
      ))}
    </div>
  );
}
