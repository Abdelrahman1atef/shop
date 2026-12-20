import type { ElementType, HTMLAttributes, ReactNode } from "react";

/**
 * The one card surface. `default` is the card a screen is built from;
 * `compact` is the same card with the small padding, for a card inside a card
 * or a dense row; `flush` drops the padding entirely for a table that owns its
 * own row padding. Every size takes its padding from the card tokens, so two
 * cards side by side are never two different sizes.
 */
export function Card({
  as,
  size = "default",
  interactive = false,
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & {
  as?: ElementType;
  size?: "default" | "compact" | "flush";
  interactive?: boolean;
  children?: ReactNode;
}) {
  const Tag = (as ?? "div") as ElementType;
  const classes = [
    "card",
    size === "compact" ? "card--compact" : "",
    size === "flush" ? "card--flush" : "",
    interactive ? "card--interactive" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  );
}
