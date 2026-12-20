import {
  Box,
  ChartNoAxesCombined,
  ClipboardCheck,
  EyeOff,
  Package,
  ShoppingBag,
  Store,
  Truck,
} from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useNavigate } from "react-router";
import { useShop } from "../../../../state/use_shop";
import { useProductsStore } from "../../state/products_store";
import type { Role } from "../../../../domain/shop";

export function OverviewMetricsSection({ role }: { role: Role }) {
  const { t, number } = useLocale();
  const { shop } = useShop();
  const navigate = useNavigate();
  const setStatus = useProductsStore((state) => state.setStatus);
  const setOwner = useProductsStore((state) => state.setOwner);
  const setPreserveFilter = useProductsStore((state) => state.setPreserveFilter);
  const admin = role === "admin";
  /** Same behaviour as before the split: a card opens the product list already filtered. */
  const openProducts = (status: string) => {
    setOwner(admin ? "all" : role);
    setStatus(status);
    setPreserveFilter(true);
    navigate("/products");
  };
  const products = shop.products.filter((p) => admin || p.owner === role);
  const count = (status: string) =>
    products.filter((p) => p.status === status).length;
  const pendingChanges = shop.proposals.filter((p) => !p.rejection).length;
  const metrics = [
    {
      title: "Total products",
      amount: products.length,
      icon: Package,
      go: () => openProducts("All"),
    },
    {
      title: "Published",
      amount: count("Published"),
      icon: Store,
      go: () => openProducts("Published"),
    },
    {
      title: "Pending review",
      amount: count("Pending") + (admin ? pendingChanges : 0),
      icon: ClipboardCheck,
      go: () => (admin ? navigate("/reviews") : openProducts("Pending")),
    },
    {
      title: admin ? "Orders" : "Rejected",
      amount: admin ? shop.orders.length : count("Rejected"),
      icon: admin ? ShoppingBag : EyeOff,
      go: () => (admin ? navigate("/orders") : openProducts("Rejected")),
    },
  ];
  void ChartNoAxesCombined;
  void Box;
  void Truck;
  return (
    <div className="metrics">
      {metrics.map(({ title, amount, icon: Icon, go }) => (
        <button key={title} onClick={go}>
          <span className="between">
            {t(title)}
            <Icon size={20} />
          </span>
          <strong>{number(amount)}</strong>
        </button>
      ))}
    </div>
  );
}
