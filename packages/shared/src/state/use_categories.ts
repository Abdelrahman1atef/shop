import { useEffect, useState } from "react";
import { err, ok } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import { readThrough } from "@shop/core/query/read";
import { fetchCategories, languageOf, type ShopCategory } from "./categories";
import { useShop } from "./use_shop";

/**
 * The categories a screen shows, as a hook.
 *
 * Kept out of `categories.ts` so the data read has no path back into the shop session: the
 * session boots the demo dataset, the boot asks the catalogue, and the catalogue asks the
 * categories — a hook that reached for the session from there closed that loop.
 */
/**
 * The categories for a screen. `from` says which source answered, so a screen can be honest about
 * it when it matters; the demo list is the fallback, not a silent replacement.
 */
export function useCategories(language: string): {
  categories: ShopCategory[];
  from: "api" | "demo";
  loading: boolean;
} {
  const { shop } = useShop();
  const fallback = shop.categories;
  const lang = languageOf(language);
  const [state, setState] = useState<{ categories: ShopCategory[]; from: "api" | "demo" }>({
    categories: fallback,
    from: "demo",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    const answer = readThrough<ShopCategory[]>(
      ["categories", lang],
      async () => {
        const rows = await fetchCategories(lang);
        return rows && rows.length
          ? ok(rows)
          : err(failure("unavailable", "Categories are unavailable."));
      },
      { staleTime: 5 * 60_000 },
    );
    Promise.resolve(answer)
      .then((value) => {
        if (!live) return;
        if (value.isOk() && value.value.length) {
          setState({ categories: value.value, from: "api" });
        }
      })
      .catch(() => {
        /* The store's own list stands. */
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [lang]);

  return { ...state, loading };
}
