import { useLayoutEffect } from "react";
import { Outlet } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { LanguageSwitch, Logo } from "@shop/core/ui";
import { AppearanceToggle } from "@shop/shared/presentation/widgets/AppearanceToggle";
import "./auth.css";

/**
 * The auth layout: sign-in and sign-up stand on their own, with no store header, no navigation
 * and no footer.
 *
 * Two panes on a wide screen — the brand on the reading side and the form on the other — and one
 * column on a phone, where the brand shrinks to the logo and a single line. The panes are placed
 * with logical properties, so Arabic mirrors without a second rule.
 */
export function AuthLayout() {
  const { t } = useLocale();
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
          <p className="auth-brand-line">{t("Dental supplies for clinics, from every seller in one order.")}</p>
          <ul className="auth-brand-points">
            <li>{t("Four suppliers, one cart and one delivery.")}</li>
            <li>{t("Sealed packs, clinic pricing, and a return window on every line.")}</li>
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
        <Outlet />
      </main>
    </div>
  );
}
