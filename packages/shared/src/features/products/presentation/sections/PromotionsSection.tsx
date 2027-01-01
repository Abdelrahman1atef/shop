import { useEffect, useState } from "react";
import { Boxes, BadgePercent, PenLine, Search } from "lucide-react";
import type { Product, Role } from "../../../../domain/shop";
import { useLocale } from "@shop/core/i18n";
import { useShop, useShopReload } from "../../../../state/use_shop";
import { Photo, SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { ScreenState } from "../../../../presentation/widgets/ScreenState";
import {
  usePromotionsCounts,
  usePromotionsScreen,
} from "../../state/use_promotions_screen";
import {
  Pagination,
  usePageSize,
} from "../../../../presentation/widgets/Pagination";

export function PromotionsSection({
  role,
  edit,
}: {
  role: Role;
  edit: (p: Product) => void;
}) {
  const { shop } = useShop();
  const reload = useShopReload();
  const { t, label, money, number } = useLocale();
  const [filter, setFilter] = useState("All products");
  const [query, search] = useState("");
  const [pageSize, setPageSize] = usePageSize("promotions", 25);
  const [page, setPage] = useState(0);
  const listing =
    filter === "Packages" ? "packages" : filter === "Offers" ? "offers" : "all";
  const screen = usePromotionsScreen(role, {
    listing,
    query,
    limit: pageSize,
    offset: page * pageSize,
  });
  const counts = usePromotionsCounts(role);
  const supplier = role === "supplier";
  const paused = supplier && !shop.settings.submissions;
  const rows = screen.status === "success" ? screen.products : [];
  const total = screen.status === "success" ? screen.total : 0;
  // A new filter or search is a new result set, so it starts at the first page.
  useEffect(() => setPage(0), [filter, query]);

  // The filter and the search both narrow a list that may still hold rows.
  const narrowed = filter !== "All products" || Boolean(query.trim());
  const empty = narrowed
    ? {
        title: t("No products match these filters."),
        action: {
          label: t("Clear filters"),
          onClick: () => {
            setFilter("All products");
            search("");
          },
        },
      }
    : {
        title: t("No products yet."),
        detail: t("Products added here appear in this list."),
      };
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
              <span>
                {choice === "Packages"
                  ? number(counts.packages)
                  : choice === "Offers"
                    ? number(counts.offers)
                    : number(counts.all)}
              </span>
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
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading packages and offers…")}>
            <SkeletonCards count={4} height={210} />
          </SkeletonGroup>
        }
        empty={!rows.length ? empty : undefined}
        errorTitle={t("We could not load the packages and offers.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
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
                  <Photo image={p.image} photos={p.photos} sizes="96px" missing={p.photoMissing} />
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
                      {p.pack
                        ? t("Pack of") + " " + number(p.pack.size)
                        : t("Packages")}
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
      </ScreenState>
      {screen.status === "success" && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPage={setPage}
          onPageSize={(size) => {
            setPageSize(size);
            setPage(0);
          }}
          label={t("Package pages")}
        />
      )}
    </div>
  );
}
