import { useLayoutEffect, type ReactNode } from "react";
import { Outlet } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { LanguageSwitch, Logo } from "@shop/core/ui";
import { AppearanceToggle } from "../widgets/AppearanceToggle";
import "../styles/auth.css";

/** Who the screen is speaking to: a clinic buying, or a seller managing their own shop. */
export type AuthAudience = "customer" | "supplier" | "admin";

const brand: Record<
  AuthAudience,
  { line: string; points: [string, string] }
> = {
  customer: {
    line: "Dental supplies for clinics, from every seller in one order.",
    points: [
      "Four suppliers, one cart and one delivery.",
      "Sealed packs, clinic pricing, and a return window on every line.",
    ],
  },
  supplier: {
    line: "Your products, your prices, your shipments, in one workspace.",
    points: [
      "Publish an offer once and every clinic in the shop can see it.",
      "Orders, shipments and returns stay in the same place.",
    ],
  },
  admin: {
    line: "The shop's own back office.",
    points: [
      "Suppliers, products and orders in one place.",
      "Every privileged change is recorded.",
    ],
  },
};

/**
 * The auth layout, shared by all three apps: sign-in and sign-up stand on their own, with no
 * store header, no navigation and no footer.
 *
 * Two panes on a wide screen — the brand on the reading side and the form on the other — and one
 * column on a phone, where the brand shrinks to the logo and a single line. The panes are placed
 * with logical properties, so Arabic mirrors without a second rule. The copy changes with the
 * audience, the frame does not.
 */
export function AuthLayout({
  audience = "customer",
  children,
}: {
  audience?: AuthAudience;
  /** The screen inside the frame; a routed screen arrives through the outlet instead. */
  children?: ReactNode;
}) {
  const { t } = useLocale();
  const copy = brand[audience];
  // The person's theme choice is theirs: apply it here too, since this layout carries no header.
  useLayoutEffect(() => {
    try {
      const saved = localStorage.getItem("dentora.theme");
      document.documentElement.dataset.theme = saved === "dark" ? "dark" : "light";
    } catch {
      /* No storage: the default theme stands. */
    }
  }, []);
  return (
    <div className="auth">
      <aside className="auth-brand">
        <Logo />
        <div className="auth-brand-copy">
          <p className="auth-brand-line">{t(copy.line)}</p>
          <ul className="auth-brand-points">
            <li>{t(copy.points[0])}</li>
            <li>{t(copy.points[1])}</li>
          </ul>
        </div>
      </aside>
      <main className="auth-panel">
        {/* The same two controls the store header carries, in the same order: the theme
            toggle, then the language switch. They travel together so a person can read the
            screen in their own language before they type anything. */}
        <div className="auth-tools">
          <AppearanceToggle />
          <LanguageSwitch />
        </div>
        {children ?? <Outlet />}
      </main>
    </div>
  );
}
