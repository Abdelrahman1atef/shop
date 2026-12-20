import type { ReactNode } from "react";
import { LanguageSwitch, Logo } from "../../../../core/ui";
import { AppearanceToggle } from "../../../../shared/presentation/widgets/AppearanceToggle";
import { market } from "../../state/market_preview_store";

export function MarketBar({ children }: { children: ReactNode }) {
  return (
    <div className="mk-bar">
      <div className="mk-width between">
        <Logo href={market} />
        {children}
        <div className="inline">
          <AppearanceToggle />
          <LanguageSwitch />
        </div>
      </div>
    </div>
  );
}
