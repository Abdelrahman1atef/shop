import { RotateCcw } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Photo } from "@shop/core/ui";
import { useShop } from "@shop/shared/state/use_shop";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import type { HomeSection } from "@shop/shared/domain/home";
import { buyAgainLines, reorderPayload } from "@shop/shared/domain/reorder";
import { RowHeading } from "../widgets/RowHeading";

/**
 * What this person bought before, ready to buy again: the same offer from the same supplier, at
 * the price it sells for today. A line whose offer is gone never appears here, because a row that
 * quietly bought a different seller's listing would be worse than a row that is missing.
 */
export function BuyAgainSection({ section }: { section: HomeSection }) {
  const { shop, send } = useShop();
  const { t, label, money, date } = useLocale();
  const { openOrders } = useStorefrontNavigation();
  const lines = buyAgainLines(shop, section.limit);
  if (!lines.length) return null;
  return (
    <section>
      <RowHeading
        section={section}
        action={{ label: t("My orders"), onClick: openOrders }}
      />
      <div className="grid">
        {lines.map((line) => (
          <article className="product buy-again" key={line.key}>
            <span className="picture">
              <Photo image={line.image} />
            </span>
            <small>
              <bdi>{line.supplierName}</bdi>
            </small>
            <span className="product-name">
              <bdi>{label(line)}</bdi>
            </span>
            <div className="product-price">
              <div className="price">
                <strong>
                  <bdi>{money(line.price)}</bdi>
                </strong>
              </div>
              <small className="unit-note">
                {t("Bought")} {date(line.date)}
              </small>
            </div>
            <button
              className="primary add"
              onClick={() =>
                send(
                  { type: "reorder", lines: [reorderPayload(line)] },
                  "Added to cart",
                )
              }
            >
              <RotateCcw size={17} />
              {t("Buy again")}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
