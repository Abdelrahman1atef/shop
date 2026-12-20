import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { ArrowUpRight, Store, type LucideIcon } from "lucide-react";
import { useLocale } from "../../../core/i18n";
import { LanguageSwitch, Logo } from "../../../core/ui";
import { AppearanceToggle } from "./AppearanceToggle";
import { AppLinks } from "./AppLinks";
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
  const { t } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const admin = role === "admin";
  return (
    <div className="workspace">
      <aside>
        <Logo />
        <div className="identity inline">
          <span>{admin ? "SA" : "NS"}</span>
          <div>
            <strong>{admin ? t("Super admin") : "Nile Supply"}</strong>
            <small>{t(admin ? "Store management" : "Supplier")}</small>
          </div>
        </div>
        <a className="text-link" href="#/market">
          <Store size={19} />
          {t("Marketplace preview")}
        </a>
        <div className="tabs">
          {tabs.map(({ path, label, icon: Icon, badge }) => (
            <button
              key={path}
              aria-current={location.pathname === path ? "page" : undefined}
              onClick={() => navigate(path)}
            >
              <Icon size={19} />
              {t(label)}
              {!!badge && <b>{badge}</b>}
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
          </div>
        </div>
        <div className="desk stack">{children}</div>
      </main>
    </div>
  );
}
