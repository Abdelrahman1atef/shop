import { useEffect, useState } from "react";
import { err, ok } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import { createApiConsumer } from "@shop/core/http/client";
import { readThrough } from "@shop/core/query/read";
import { categoryListSchema } from "@shop/contract/catalog";
import type { Shop } from "../domain/shop";
import { useShop } from "./use_shop";

/**
 * The categories the storefront shows, read from the API and cached, with the demo store as the
 * fallback.
 *
 * The screens were built on the store's own category list, and that shape is what they keep
 * receiving: the API row is mapped onto it, so a screen does not learn a second vocabulary. When
 * the API cannot answer — offline, a dev server with no API behind it — the store's list is used
 * instead, which is why the shop never goes blank over a failed read.
 */
export type ShopCategory = Shop["categories"][number];

let api = createApiConsumer();

/** The one seam, the same way the session has one: a test swaps the consumer, not the screen. */
export function setCategoriesTransport(next: typeof api | null): void {
  api = next ?? createApiConsumer();
}

const languageOf = (value: string): "ar" | "en" => (value === "en" ? "en" : "ar");

export function toShopCategory(
  row: {
    id: string;
    name: string;
    nameAr: string;
    nameEn: string;
    imageKey: string | null;
    listed: boolean;
    version: number;
  },
  index: number,
): ShopCategory {
  return {
    id: row.id,
    name: row.nameEn,
    ar: row.nameAr,
    // The screens carry an index into the local image set; a row with no image takes the first
    // slot, which is the placeholder the screens already know how to draw.
    image: row.imageKey ? index % 12 : 0,
    template: row.nameEn,
    listed: row.listed,
    version: row.version,
  } as ShopCategory;
}

/** The API's tree, flattened to the parents and children the navigation lists. */
export async function fetchCategories(language: "ar" | "en"): Promise<ShopCategory[] | null> {
  const result = await api.get(`/categories?lang=${language}`, categoryListSchema);
  if (result.isErr()) return null;
  const rows = result.value.items.flatMap((parent) => [parent, ...parent.children]);
  return rows.map((row, index) => toShopCategory(row, index));
}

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
