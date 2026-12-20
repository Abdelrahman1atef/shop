import { useState } from "react";
import { Boxes, BadgePercent, PenLine, Search } from "lucide-react";
import type { Product, Role } from "../../../../shared/domain/shop";
import { useLocale } from "../../../../core/i18n/index";
import { useShop } from "../../../../shared/state/use_shop";
import { Photo } from "../../../../core/ui";

export function PromotionsSection({
  role,
  edit,
}: {
  role: Role;
  edit: (p: Product) => void;
}) {
  const { shop } = useShop();
  const { t, label, money } = useLocale();
  const [filter, setFilter] = useState("All products");
  const [query, search] = useState("");
  const supplier = role === "supplier";
  const paused = supplier && !shop.settings.submissions;
  const listings = shop.products.filter((p) => !supplier || p.owner === role);
  function accepts(p: Product, choice: string) {
    return choice === "Packages"
      ? !!p.pack
      : choice === "Offers"
        ? !!(p.original || p.pack?.original)
        : true;
  }
  const rows = listings
    .filter(
      (p) =>
        accepts(p, filter) &&
        [p.name, p.brand, p.ar, p.id]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(!!b.pack) * 2 +
        Number(!!b.original) -
        Number(!!a.pack) * 2 -
        Number(!!a.original),
    );
  return (
    <div className="stack promo-list">
      {supplier && (
        <p className={paused ? "warning" : "info"}>
          {t(
            paused
              ? "Supplier submissions are paused."
              : shop.settings.review
                ? "Products stay off the storefront until approved."
                : "New submissions publish immediately.",
          )}
        </p>
      )}
      <div className="between promo-tools">
        <div className="order-filters inline">
          {["All products", "Packages", "Offers"].map((choice) => (
            <button
              key={choice}
              aria-pressed={choice === filter}
              onClick={() => setFilter(choice)}
            >
              {t(choice)}{" "}
              <span>{listings.filter((p) => accepts(p, choice)).length}</span>
            </button>
          ))}
        </div>
        <label className="inline">
          <Search size={17} />
          <input
            type="search"
            aria-label={t("Search products")}
            placeholder={t("Search products")}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <div className="promotion-cards">
        {rows.map((p) => {
          const blocked = supplier
            ? paused ||
              p.status === "Hidden" ||
              (p.status === "Pending" && !shop.settings.review)
            : p.status === "Pending" || p.status === "Rejected";
          return (
            <article key={p.id} className="panel stack promo-card">
              <div className="inline">
                <Photo image={p.image} />
                <div>
                  <small>
                    {p.brand} · {p.id}
                  </small>
                  <h3>
                    <bdi>{label(p)}</bdi>
                  </h3>
                </div>
              </div>
              <div className="between">
                <span className={"pill " + p.status}>{t(p.status)}</span>
                <small>
                  {t(p.owner === "supplier" ? "Supplier" : "Super admin")}
                </small>
              </div>
              <div className="promo-prices">
                <div>
                  <small className="inline">
                    <BadgePercent size={16} />
                    {t("Single unit")}
                  </small>
                  <strong>
                    <bdi>{money(p.price)}</bdi>
                  </strong>
                  {p.original && (
                    <del>
                      <bdi>{money(p.original)}</bdi>
                    </del>
                  )}
                </div>
                <div>
                  <small className="inline">
                    <Boxes size={16} />
                    {p.pack ? t("Pack of") + " " + p.pack.size : t("Packages")}
                  </small>
                  {p.pack ? (
                    <>
                      <strong>
                        <bdi>{money(p.pack.price)}</bdi>
                      </strong>
                      {p.pack.original && (
                        <del>
                          <bdi>{money(p.pack.original)}</bdi>
                        </del>
                      )}
                    </>
                  ) : (
                    <small>{t("Not set")}</small>
                  )}
                </div>
              </div>
              <button
                className="secondary"
                disabled={blocked}
                onClick={() => edit(p)}
              >
                <PenLine size={16} />
                {t("Edit pricing")}
              </button>
            </article>
          );
        })}
      </div>
      {!rows.length && <p className="panel muted">{t("No products found.")}</p>}
    </div>
  );
}
