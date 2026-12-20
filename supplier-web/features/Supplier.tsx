import { Workspace } from "../../management/features/Workspace";
export function Supplier() {
  return (
    <Workspace
      role="supplier"
      tabs={[
        "Overview",
        "Products",
        "Packages & offers",
        "Categories",
        "Store pages",
        "Accounting",
      ]}
    />
  );
}
