import type { ReactNode } from "react";

export function WorkspaceTitle({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="between desk-title">
      <h1>{title}</h1>
      {children}
    </div>
  );
}
