import type { ReactNode } from "react";
import { AppModal } from "../../../core/ui";
import { useShop } from "../../state/use_shop";

/** Dialog that surfaces the session error line, like the original shell. */
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const { error } = useShop();
  return (
    <AppModal title={title} close={close} error={error}>
      {children}
    </AppModal>
  );
}
