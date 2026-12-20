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
    // Remember what had focus, so closing the dialog (Escape, backdrop, cancel or
    // save) puts the caret back on the control that opened it instead of dropping
    // it on the body.
    const openedFrom = document.activeElement as HTMLElement | null;
    el.showModal();
    // A dialog that offers a safe choice marks it, and it wins over the close X.
    const wanted = el.querySelector<HTMLElement>("[data-autofocus]");
    if (wanted) wanted.focus();
    return () => {
      el.close();
      if (openedFrom && document.contains(openedFrom)) openedFrom.focus();
    };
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
