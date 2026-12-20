import type { ReactNode } from "react";
import "../theme/state.css";

/**
 * Skeletons hold a screen's layout while it loads, so the page does not jump
 * when the data arrives. Each group is one busy region with a translated label,
 * so a screen reader hears "Loading products" once instead of nothing.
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
    <div
      className={"skeleton" + (className ? " " + className : "")}
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      {children}
    </div>
  );
}

export function Skeleton({
  height = 16,
  width = "100%",
  radius,
}: {
  height?: number | string;
  width?: number | string;
  radius?: number;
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
          height={13}
          width={index === lines - 1 ? "62%" : "100%"}
        />
      ))}
    </div>
  );
}

/** The product, category and promotion grids. */
export function SkeletonCards({
  count = 8,
  height = 246,
}: {
  count?: number;
  height?: number;
}) {
  return (
    <div className="skeleton-cards">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} height={height} radius={16} />
      ))}
    </div>
  );
}

/** The record tables in the admin and supplier apps. */
export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    <div className="skeleton-rows">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} height={58} radius={10} />
      ))}
    </div>
  );
}
