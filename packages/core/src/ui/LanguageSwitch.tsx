import { Globe2 } from "lucide-react";
import { useLocale } from "../i18n";

export function LanguageSwitch() {
  const { toggle, rtl } = useLocale();
  return (
    <button className="inline language" onClick={toggle}>
      <Globe2 size={18} />
      {rtl ? "English" : "العربية"}
    </button>
  );
}
