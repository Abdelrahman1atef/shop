import { useLayoutEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useLocale } from "../../../core/i18n";
import { useShop } from "../../state/use_shop";

const preference = "dentora.theme";
function readTheme() {
  try {
    return localStorage.getItem(preference) === "dark";
  } catch {
    return false;
  }
}

export function AppearanceToggle() {
  const { shop } = useShop();
  const { t } = useLocale();
  const [dark, setDark] = useState(readTheme);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useLayoutEffect(() => {
    document.documentElement.dataset.accent = shop.accent;
  }, [shop.accent]);
  useLayoutEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === preference || event.key === null) setDark(readTheme());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const title = t(dark ? "Switch to light mode" : "Switch to dark mode");
  return (
    <button
      className="icon appearance"
      aria-label={title}
      title={title}
      onClick={() => {
        setDark(!dark);
        try {
          localStorage.setItem(preference, dark ? "light" : "dark");
        } catch {
          /* Use the current page only. */
        }
      }}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
