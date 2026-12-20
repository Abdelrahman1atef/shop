import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "text";
export type ButtonSize = "sm" | "md" | "lg";

/**
 * The one button. Three sizes and five variants, all of them measured from the
 * control tokens, so no screen can hand-roll a fourth height.
 *
 * The variant also emits the older class name (`primary`, `secondary`,
 * `danger`, `text-link`) that the screens still write by hand, so a button
 * built from this component and one built from `className="primary"` render
 * with exactly the same metrics during the migration.
 */
const variantClass: Record<ButtonVariant, string> = {
  primary: "btn--primary primary",
  secondary: "btn--secondary secondary",
  ghost: "btn--ghost",
  danger: "btn--danger danger",
  text: "btn--text text-link",
};

export function Button({
  variant = "primary",
  size = "md",
  block = false,
  iconOnly = false,
  loading = false,
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Fills the row it sits in. */
  block?: boolean;
  /** A square button holding one icon; pair it with an aria-label. */
  iconOnly?: boolean;
  /** Announces that the action is running and stops a second press. */
  loading?: boolean;
  children?: ReactNode;
}) {
  const classes = [
    "btn",
    variantClass[variant],
    size === "sm" ? "btn--sm" : size === "lg" ? "btn--lg" : "",
    block ? "btn--block" : "",
    iconOnly ? "btn--icon" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type={type}
      className={classes}
      aria-busy={loading || undefined}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {children}
    </button>
  );
}
