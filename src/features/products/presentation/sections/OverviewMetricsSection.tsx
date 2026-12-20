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
import { useLocale } from "../../../../core/i18n";
import { useNavigate } from "react-router";
import { useShop } from "../../../../shared/state/use_shop";
import type { Role } from "../../../../shared/domain/shop";

export function OverviewMetricsSection({ role }: { role: Role }) {
  const { t } = useLocale();
  const { shop } = useShop();
  const navigate = useNavigate();
  const admin = role === "admin";
  const products = shop.products.filter((p) => admin || p.owner === role);
  const count = (status: string) =>
    products.filter((p) => p.status === status).length;
  const pendingChanges = shop.proposals.filter((p) => !p.rejection).length;
  const metrics = [
    {
      title: "Total products",
      amount: products.length,
      icon: Package,
      go: () => navigate("/products"),
    },
    {
      title: "Published",
      amount: count("Published"),
      icon: Store,
      go: () => navigate("/products"),
    },
    {
      title: "Pending review",
      amount: count("Pending") + (admin ? pendingChanges : 0),
      icon: ClipboardCheck,
      go: () => navigate(admin ? "/reviews" : "/products"),
    },
    {
      title: admin ? "Orders" : "Rejected",
      amount: admin ? shop.orders.length : count("Rejected"),
      icon: admin ? ShoppingBag : EyeOff,
      go: () => navigate(admin ? "/orders" : "/products"),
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
          <strong>{amount}</strong>
        </button>
      ))}
    </div>
  );
}
