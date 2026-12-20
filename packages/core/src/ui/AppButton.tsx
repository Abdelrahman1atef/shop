import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Button, type ButtonVariant } from "./Button";

/**
 * The older name for the button, kept so the screens that import it keep
 * working. It is the same component: one button, one set of sizes.
 */
export function AppButton({
  variant = "primary",
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  children?: ReactNode;
}) {
  return (
    <Button variant={variant} className={className} {...rest}>
      {children}
    </Button>
  );
}
