import type { ReactNode } from "react";

export function AppToast({
  children,
  failed = false,
  close,
}: {
  children: ReactNode;
  failed?: boolean;
  close: () => void;
}) {
  return (
    <button
      className="toast"
      role={failed ? "alert" : "status"}
      onClick={close}
    >
      {children}
    </button>
  );
}
