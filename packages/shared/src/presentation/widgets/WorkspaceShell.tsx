import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { ArrowUpRight, LogOut, UserRound, type LucideIcon } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { firstLetterInScript } from "@shop/core/i18n/initials";
import { LanguageSwitch, Logo } from "@shop/core/ui";
import { AppearanceToggle } from "./AppearanceToggle";
import { AppLinks } from "./AppLinks";
import { useSession, useSessionStore } from "../../state/session";
import type { Role } from "../../domain/shop";
import "../styles/workspace.css";

export type WorkspaceTab = {
  path: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
};

export function WorkspaceShell({
  role,
  tabs,
  children,
}: {
  role: Role;
  tabs: WorkspaceTab[];
  children: ReactNode;
}) {
  const { t, number, label } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const admin = role === "admin";
  const session = useSession(role);
  const signOut = useSessionStore((state) => state.signOut);
  // Who the workspace is acting as. The role's own name is only what a screen rendered outside
  // the gate falls back to; inside it there is always a session.
  const name = session ? label(session) : t(admin ? "Super admin" : "Supplier");
  // The letter comes from the name as it is shown, in the script it is shown in.
  const initial = firstLetterInScript(name);
  return (
    <div className="workspace">
      <aside>
        <Logo />
        <div className="identity inline">
          <span>
            {initial ?? <UserRound size={18} aria-hidden="true" />}
          </span>
          <div>
            <strong>{name}</strong>
            <small>{t(admin ? "Store management" : "Supplier")}</small>
          </div>
        </div>
        <div className="tabs">
          {tabs.map(({ path, label, icon: Icon, badge }) => (
            <button
              key={path}
              aria-current={location.pathname === path ? "page" : undefined}
              onClick={() => navigate(path)}
            >
              <Icon size={19} />
              {t(label)}
              {!!badge && <b>{number(badge)}</b>}
            </button>
          ))}
        </div>
        <div className="switcher">
          <AppLinks />
        </div>
      </aside>
      <main className="office">
        <div className="between bar">
          <div className="inline">
            <span className="demo">{t("Demo store")}</span>
            <a href="/" className="inline">
              {t("View store")}
              <ArrowUpRight className="direction" size={16} />
            </a>
          </div>
          <div className="inline">
            <AppearanceToggle />
            <LanguageSwitch />
            {session && (
              <button className="text-link" onClick={signOut}>
                <LogOut size={17} className="direction" />
                {t("Sign out")}
              </button>
            )}
          </div>
        </div>
        <div className="desk stack">{children}</div>
      </main>
    </div>
  );
}
