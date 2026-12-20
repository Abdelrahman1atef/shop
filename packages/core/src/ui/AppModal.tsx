import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useLocale } from "../i18n";

/** Presentational dialog. Feature code supplies its own error line. */
export function AppModal({
  title,
  close,
  children,
  error,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  error?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useLocale();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dialog-inner">
        <div className="between">
          <h2>{title}</h2>
          <button aria-label={t("Close")} className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {error && (
          <p className="warning" role="alert">
            {error}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}
